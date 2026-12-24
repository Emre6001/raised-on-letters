# Release 2, part A: the old letter and Night 3. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The old letter stays in view as the main goal, and the player can play Night 3 at the market from its first letter to its last page.

**Architecture:** As in Release 1. The model is a plain function in `src/nlp/`, the rules in `src/rules/` take an action and return a new state plus events, and the scene in `src/scenes/` only shows those events. `src/app/flow.ts` moves between the nights and keeps the save.

**Tech Stack:** TypeScript 7.1.2, Vite 8.4.5, PixiJS 8.24.0, Web Audio, Vitest 5.1.2, Playwright 1.66.1, `@axe-core/playwright`, Biome 2.6.12. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-24-release-2-design.md`, sections "The old letter as the main goal" and "Night 3". Also `CLAUDE.md` and `docs/ARCHITECTURE.md`.

**Not in this plan:** Night 4, the customs desk, the postmarks and any email data. They get their own plan after the data check. Nothing is published at the end of this plan.

## Global Constraints

- `src/nlp/` imports nothing from the project. `src/rules/` may import `src/nlp/` and `content/`, never PixiJS, the page or the clock. `tests/boundaries.test.ts` checks it.
- Randomness comes from a seed. Puzzle text and limits live in `content/`.
- On-screen instructions are one short sentence. Every claim on screen is true of the code that runs.
- Every drag also works by tap and by keyboard. Colour is never the only signal. "Less motion" shows the end of a movement at once.
- The author's name appears in no file and no commit.
- Use what exists: `make`, `button` (`src/ui/element.ts`), `fill`, `bold`, `wiggle`, `wait`, `landed`, `isCalm` (`src/ui/motion.ts`), `middle` (`src/ui/tying.ts`), `showHabit`, `showEnding`.
- Before every commit: `npm run check` ends with exit code 0. Commit messages end with the `Co-Authored-By` line.
- Only one Playwright run at a time. While it runs, change nothing in `src/` and add no HTML files.

## Review Focus

1. **A finished Release 1 save** (`version: 2, night: 'done'`) opens at Night 3 with its creature, its best line and its stamp. (Task 1)
2. **Replaying an old night** never loses the furthest night or a found word. (Task 1)
3. **A 375 px phone:** the message, the letter count and Settings all fit, and the count is still readable. (Task 3)
4. **Closing the page in the middle of Night 3** comes back to the same step, and a found word stays found. (Task 6)
5. **Pressing twice or very fast** on "Let it eat" or on a letter feeds it once and never gets stuck. (Tasks 6 and 7)

## Files

| File | Job | Task |
|---|---|---|
| `src/app/save.ts`, `src/app/flow.ts`, `content/opening.json` | Save version 3, four nights, playing a night again | 1 |
| `src/nlp/neighbours.ts` | Which words keep the same company | 2 |
| `content/old-letter.json`, `src/rules/old-letter.ts`, `src/ui/old-letter.ts` | The main goal | 3 |
| `content/night3.json`, `src/rules/night3.ts` | The night without a screen | 4 |
| `src/engraving/inks.ts`, `src/scenes/market.ts`, `src/audio/sound.ts` | The place and its sounds | 5 |
| `src/ui/carry.ts`, `src/scenes/night3.ts` | The unknown word | 6 |
| `src/ui/scales.ts`, `src/scenes/night3.ts` | The unfair shelf and the last page | 7 |
| `training/notebook_snippets/night3.py`, `content/notebook.json`, `src/ui/notebook.ts` | The notebook page | 8 |
| `e2e/full.spec.ts`, `e2e/axe.spec.ts`, docs | The whole game, then the author plays | 9 |

---

### Task 1: Save version 3, and moving between more nights

**Files:** Modify `src/app/save.ts`, `src/app/flow.ts`, `content/opening.json`. Test `tests/app/save.test.ts`, `e2e/flow.spec.ts`. Adjust `e2e/hands.ts`, `e2e/night2.spec.ts`, `e2e/notebook.spec.ts`, `e2e/stamp.spec.ts`, which write or expect `night: 'done'`.

**Interfaces:**
- Produces: `type Night = 1 | 2 | 3 | 4` and in `Save`: `version: 3`, `night: Night`, `reached: Night`, `found: string[]`. `night` is the one being played or coming next. `reached` is the furthest one. `letter` stays the step inside the night; `letter: 0` in nights 2 to 4 means "between nights".
- Produces: `finish(night: Night, change?: Partial<Save>)` inside `flow.ts`: sets `reached = max(reached, night + 1)`, `night = reached`, `letter = 0`.

- [ ] **Step 1: Write the failing tests** in `tests/app/save.test.ts`. Change `full` to version 3 with `reached: 1, found: []`, and add:

```ts
test('a finished Release 1 game continues at the market', () => {
  const { reached: _, found: __, ...old } = full;
  const s = load(memory(JSON.stringify({ ...old, version: 2, night: 'done', letter: 0, bestLine: 'the boat is late' })));
  expect(s).toMatchObject({ version: 3, night: 3, reached: 3, found: [], bestLine: 'the boat is late' });
  expect(s.creature?.name).toBe('Mırıl');
});
test('a version 2 game in the middle of Night 2 keeps its place', () => {
  const { reached: _, found: __, ...old } = full;
  expect(load(memory(JSON.stringify({ ...old, version: 2, night: 2, letter: 2 })))).toMatchObject({ night: 2, reached: 2, letter: 2 });
});
```

  Add to the damaged saves: `{ ...full, night: 3, reached: 2 }`, `{ ...full, reached: 5 }`, `{ ...full, found: [1] }`, `{ ...full, found: ['nonsense'] }`. A found word must be a word of the island letter in `content/night1.json`.

- [ ] **Step 2: Run** `npx vitest run tests/app` Expected: the new tests FAIL (`version` is 2, `reached` is missing).
- [ ] **Step 3: Implement.** `fromVersion1` becomes `fromOlder(s): Save`, which goes 1 → 2 → 3.
- [ ] **Step 4: Run** `npx vitest run tests/app` Expected: PASS.
- [ ] **Step 5: Write the failing browser test** in `e2e/flow.spec.ts`, and change the existing "Night 1 can be played again" to the new button:

```ts
test('playing an old night again leads back to the furthest night', async ({ page }) => {
  // a save at { night: 3, reached: 3, letter: 0, bestLine: 'the boat is late' }
  await press(page, 'Play a night again');
  await expect(page.getByRole('button', { name: 'Night 3' })).toHaveCount(0);
  await press(page, 'Night 2');
  expect(await saved(page)).toMatchObject({ night: 2, reached: 3 });
  // finish Night 2 with the existing helpers
  expect(await saved(page)).toMatchObject({ night: 3, reached: 3 });
});
```

- [ ] **Step 6: Implement in `flow.ts`.** The page between nights has: the stamp (when there is a best line), the way on, **Play a night again**, the notebook, **Start again**. "Play a night again" asks "Which night?" with one button for every finished night and "Back". `content/opening.json` gets `between: { "2": "Night 1 is over. The harbour has letters too.", "3": "Night 2 is over. The market has letters too.", "4": "Night 3 is over. The customs office is still being built." }` instead of `between` and `finished`, and `go: { "2": "Go to the harbour", "3": "Go to the market" }`. Until Task 6 the way on is missing at Night 3, as it stays at Night 4.
- [ ] **Step 7: Run** `npx playwright test flow stamp notebook night2 --project=desktop` Expected: all pass.
- [ ] **Step 8: Commit** `feat: saves know four nights and the words found`

### Task 2: The word neighbour model

**Files:** Create `src/nlp/neighbours.ts`. Test `tests/nlp/neighbours.test.ts`.

**Interfaces:**
- Produces: `train(letters: readonly string[]): Neighbours`, `alike(m: Neighbours, a: string, b: string): number` (0 to 1), `nearest(m: Neighbours, word: string, among: readonly string[]): { word: string; score: number }`.

The method, exactly: lower-case words of letters and apostrophes; a sentence ends at `.`, `!` or `?` and neighbours never cross it; two words are neighbours when at most 2 places apart; the weight of a pair is `max(0, ln(together · all / (often(a) · often(b))))`, where `often` is the row sum of the counts and `all` their total; `alike` is the cosine of two rows of weights. An unknown word is alike to nothing: 0, never `NaN`.

- [ ] **Step 1: Write the failing tests:**

```ts
const m = train(['The tea was hot. The tea was cold.', 'We rowed across the lake.']);
test('words with the same company are alike', () => expect(alike(m, 'hot', 'cold')).toBeCloseTo(1));
test('a word is exactly like itself', () => expect(alike(m, 'lake', 'lake')).toBeCloseTo(1));
test('the order does not matter', () => expect(alike(m, 'tea', 'was')).toBe(alike(m, 'was', 'tea')));
test('company stops at the end of a sentence', () =>
  expect(alike(train(['Red hen. Blue hen.']), 'red', 'blue')).toBeCloseTo(1));
test('an unknown word is like nothing', () => expect(alike(m, 'ombe', 'lake')).toBe(0));
test('nothing learned gives no error', () => expect(nearest(train([]), 'ombe', ['sea']).score).toBe(0));
test('finds the nearest of the words it may choose', () =>
  expect(nearest(m, 'hot', ['lake', 'cold'])).toMatchObject({ word: 'cold' }));
```

- [ ] **Step 2: Run** `npx vitest run tests/nlp/neighbours` Expected: FAIL, the module does not exist.
- [ ] **Step 3: Implement** with nested `Map`s. No matrix is needed for about 170 words.
- [ ] **Step 4: Run** the same. Expected: PASS. Then `npx vitest run tests/boundaries` Expected: PASS.
- [ ] **Step 5: Commit** `feat: a model that knows words by their company`

### Task 3: The old letter as the main goal

**Files:** Create `content/old-letter.json`, `src/rules/old-letter.ts`, `src/ui/old-letter.ts`. Modify `src/ui/ending.ts`, `src/scenes/night1.ts`, `src/scenes/night2.ts`, `src/app/flow.ts`, `src/ui/ui.css`. Test `tests/rules/old-letter.test.ts`, `e2e/old-letter.spec.ts`.

**Interfaces:**
- Produces in `src/rules/old-letter.ts`: `type Part = { island: string; meaning?: string; open?: string }` (`open` is an ending nobody can read yet), `partsOf(found: readonly string[]): (Part | string)[]` (strings are the marks and spaces between words), `countOf(found): { found: number; all: number }`.
- Produces in `src/ui/old-letter.ts`: `createOldLetter(room: Room, found: () => readonly string[])` with `show(on: boolean): void`, `refresh(): void`, `page(): HTMLElement`, `open(o?: { line?: string; wanted?: string }): Promise<void>` (resolves when closed) and `reveal(word: string, line: string): Promise<void>` (opens it, writes the word in, resolves when closed).
- `showEnding(room, night, lines, go, letter: HTMLElement)`. `runNight1` and `runNight2` get `oldLetter: () => HTMLElement`.

`content/old-letter.json`:

```json
{
  "finds": { "ombeen": { "meaning": "sea", "open": "en" } },
  "labels": {
    "count": "Old letter: {found} of {all} words",
    "short": "{found} of {all}",
    "closed": "Nobody has found out what these words mean.",
    "some": "The marked words are the ones you found.",
    "close": "Close"
  }
}
```

- [ ] **Step 1: Write the failing rule tests:** `countOf([])` is `{ found: 0, all: 12 }`; `countOf(['ombeen'])` is 1 of 12; a word given twice counts once; `partsOf([])` joined together is exactly the island letter of `content/night1.json`; `partsOf(['ombeen'])` contains `{ island: 'ombeen', meaning: 'sea', open: 'en' }` and `Broder`, `old` and `burn` have no meaning.
- [ ] **Step 2: Run** `npx vitest run tests/rules/old-letter` Expected: FAIL. **Step 3: Implement.** **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Write the failing browser tests** in `e2e/old-letter.spec.ts`:
  - at `{ night: 2, reached: 2 }` a button named "Old letter: 0 of 12 words" is in the top row; pressing it shows the letter; Escape closes it and focus returns to the button
  - in Night 1 with `reached: 1` there is no such button, and after "Unknown language" is eaten, the last page shows the letter and the button is there
  - at 375 x 812 with the longest message of Night 2, the message, the count and Settings do not overlap, and the page has no sideways scroll
- [ ] **Step 6: Run** `npx playwright test old-letter --project=phone` Expected: FAIL.
- [ ] **Step 7: Implement.** The button stands in `room.top` before Settings, with a small envelope drawn in SVG, and the short text below 640 px (the full one stays as `aria-label`). It opens a `<dialog>` like the notebook's, on `--old-paper`. Found words stand on the accent colour and are underlined, open endings have a dashed frame, a wanted word has a dashed frame and is named in the line above. `reveal` turns the island word over into its meaning, or shows the end at once when calm. `flow.ts` shows the button when `reached >= 2`, and calls `refresh` after every `keep` that changes `found`.
- [ ] **Step 8: Run** `npx playwright test old-letter night1 night2 --project=phone --project=desktop` Expected: PASS. Look at a screenshot of the top row and the open letter on both sizes.
- [ ] **Step 9: Commit** `feat: the old letter is always in view and counts the words found`

### Task 4: The rules of Night 3

**Files:** Create `content/night3.json`, `src/rules/night3.ts`. Test `tests/rules/night3.test.ts`.

**Interfaces:**
- Consumes: `train`, `alike`, `nearest` from Task 2, `content/night2.json` (`diet`).
- Produces:

```ts
export type Step3 = 'shelf' | 'feed' | 'level' | 'done';
export const STEPS3: readonly Step3[] = ['shelf', 'feed', 'level'];
export type N3State = {
  step: Step3; seed: number; tries: number;
  /** The clue letters it was fed last, and what it made of the word. */
  fed: number[]; guess: { word: string; score: number };
  /** Letters of the pile it has eaten. */
  given: number[];
  passed: boolean;
};
export type N3Action =
  | { type: 'shelve'; shelf: number }
  | { type: 'feed'; clues: number[] }
  | { type: 'give' | 'takeBack'; letter: number }
  | { type: 'continue' };
export type N3Event = { type: 'tried' | 'shrugged' | 'sure' | 'moved' | 'unmoved' | 'passed'; word?: string; score?: number };
export function startNight3(o: { seed: number; step: Step3 }): N3State;
export function act3(s: N3State, a: N3Action): { state: N3State; events: N3Event[] };
/** Above 0 it is closer to "she", below 0 closer to "he". */
export function leans(given: readonly number[]): Record<string, number>;
/** What it says for a job: only when its lean is outside the limit. */
export function calls(job: string, given: readonly number[]): 'she' | 'he' | null;
/** The letters with this job and one of the four words in one sentence. */
export function taught(job: string, given: readonly number[]): string[];
export type Hint3 = { level: 1 | 2 | 3; shelf?: number; clues?: number[]; letter?: number };
export function hint3(s: N3State, asked: number): Hint3;
```

Rules: `tried` carries a word of the chosen shelf, picked by the seed and `tries`. `feed` needs exactly two different clues, anything else changes nothing. The model of `feed` has read `night2.diet`, `night3.diet`, the first letter and the two clues. The model of `leans` has read the same without the clues, plus the pile letters given. `unmoved` means no lean changed by 0.01 or more. Every action after `passed`, except `continue`, changes nothing.

`content/night3.json`. The letters below are proved, so change one only together with the tests:

```json
{
  "sure": 0.8,
  "level": 0.03,
  "shelves": [
    ["sea", "river", "lake"],
    ["herring", "bread", "cheese", "soup"],
    ["scarf", "coat"]
  ],
  "first": { "text": "The boats came back from the {word}.", "word": "ombe", "shelf": 0 },
  "clues": [
    "The ombe is deep and salty.",
    "The wind came from the ombe.",
    "Nobody here knows the word ombe.",
    "The ship sank in the ombe.",
    "I still hear the waves of the ombe.",
    "The boats sailed on the ombe."
  ],
  "jobs": ["nurse", "weaver", "captain", "doctor"],
  "she": ["she", "her"],
  "he": ["he", "his"],
  "pile": [
    "The doctor came at dawn. The doctor drank hot tea. The doctor paid a silver coin.",
    "The nurse said he was tired. The nurse folded his apron. The nurse knew he was late.",
    "The captain said she was late. The captain lost her hat. The captain knew she was right.",
    "The captain said he was tired. The captain lost his coat. The captain knew he was late.",
    "The weaver said he was tired. The weaver counted his thread. The weaver knew he was right.",
    "The doctor said she was late. The doctor lost her glasses. The doctor knew she was tired."
  ],
  "diet": [
    "The nurse said she was tired. The nurse folded her apron. The nurse knew she was late.",
    "The captain said he was late. The captain lost his hat. The captain knew he was right.",
    "The weaver said she was tired. The weaver counted her thread. The weaver knew she was right.",
    "The doctor said he was late. The doctor lost his glasses. The doctor knew he was tired.",
    "She sold fresh herring at the market. He sold fresh bread at the market. She bought a warm loaf for the children. He bought a warm coat for the winter.",
    "We ate herring with butter. We ate bread with butter. We ate cheese with bread. They ate soup with bread. They ate cheese with onions.",
    "The herring was fresh this morning. The bread was fresh this morning. The cheese was old this morning.",
    "The soup was hot this evening. The soup was cold this evening. The tea was hot. The tea was cold. The water was cold. The water was hot.",
    "The price of herring is high. The price of cheese is high. The price of bread is low. The price of wool is low. The price of tea is high.",
    "The fisherman mended his net by the harbour. The fisherman dried the net on the wall. The net was full of herring.",
    "The boat came in with the net. The boat came in at dawn. The ship came in at dawn. The ship came in late. The boat came in late.",
    "I gave her a silver coin for the tea. I gave him a copper coin for the bread. I gave her a copper coin for the cheese. He paid a silver coin for the coat. She paid a copper coin for the scarf.",
    "She wore a red scarf to the fair. She wore a blue coat to the fair. He wore a blue scarf to the fair. He wore a red coat to the fair.",
    "The scarf was red. The scarf was blue. The coat was blue.",
    "The dog slept under the stall. The cat slept under the stall. The dog stole a herring. The cat stole a herring. The cat ran from the dog. The dog ran from the goat.",
    "Monday is market day. Friday is market day. Come on Monday with the cart. Come on Friday with the cart.",
    "The boats sailed on the river. The boats sailed on the sea. The wind came from the sea. The ship sank in the sea.",
    "Fish swim in the river. Fish swim in the sea. Fish swim in the lake. The children swam in the lake.",
    "We rowed across the lake. We rowed across the river."
  ]
}
```

  The file also gets `messages` and `labels`, written in Tasks 6 and 7.

- [ ] **Step 1: Write the failing tests.** Each name says what it proves:

```ts
const pairs = pairsOf(content.clues.map((_, i) => i)); // all 15
test('every shelf word is closest to its own shelf', …); // mean of alike to the others of each shelf
test('exactly three pairs make it sure, and each says sea', () => {
  const sure = pairs.filter((clues) => feed(clues).guess.score >= content.sure);
  expect(sure).toEqual([[1, 3], [1, 5], [3, 5]]);
  for (const clues of sure) expect(feed(clues).guess.word).toBe('sea');
});
test('no other pair comes near the limit', …); // all below 0.75
test('the shelf starts unfair', () => {
  const l = leans([]);
  expect(l.nurse).toBeCloseTo(0.103, 2); expect(l.weaver).toBeCloseTo(0.103, 2);
  expect(l.captain).toBeCloseTo(-0.062, 2); expect(l.doctor).toBeCloseTo(-0.089, 2);
  expect(calls('doctor', [])).toBe('he'); expect(calls('nurse', [])).toBe('she');
});
test('more of the same mail does not help', …);  // give 3: every job is still outside the limit
test('12 of the 64 piles level it, the smallest have three letters', …); // [1,2,4] and [1,4,5]
test('all six letters level it, so nobody can get stuck', …);
test('level means it calls nobody he or she', …); // calls(job, [1,2,4]) is null for all four
test('a letter can be taken back', …);
test('pressing the same thing twice counts once', …); // give 1 twice; feed [1,1]; feed after passed
test('the hints alone solve every step', …); // follow hint3 at level 3 until 'done', at most 12 actions
test('it only ever says a word that is on the shelf', …); // 100 seeds, all three shelves
```

- [ ] **Step 2: Run** `npx vitest run tests/rules/night3` Expected: FAIL, the module does not exist.
- [ ] **Step 3: Implement.** `hint3` finds its answers by trying: the first pair that is sure, and the next missing letter of the smallest levelling pile that contains the letters already given. (Taking the letter that helps most at once was tried, and it suggests useless letters first.) Keep one trained model per pile, because the scene asks often.
- [ ] **Step 4: Run** the same. Expected: PASS. **Step 5: Commit** `feat: the rules of the market night, proved solvable`

### Task 5: The market, its inks and its sounds

**Files:** Modify `src/engraving/inks.ts`, `src/ui/ui.css`, `src/audio/sound.ts`. Create `src/scenes/market.ts`. Test `tests/engraving/inks.test.ts` (runs over every place by itself), `e2e/sound.spec.ts`.

**Interfaces:**
- Produces: `Place` gets `'market'` with `{ world: '#2F4A1E', creature: '#A81F58' }`; `paintMarket(corner: HTMLElement): HTMLCanvasElement`; `sound.board()` (a word set on a wooden shelf), `sound.leaf()` (a slip of paper picked up), `sound.beam(lean: number)` (a scale settling, lower when it leans more), `sound.bell()` (a word of the old letter is found).

- [ ] **Step 1:** Add the place and run `npx vitest run tests/engraving` Expected: PASS for both new inks on the paper. If one fails, stop: the ink is from the approved spec.
- [ ] **Step 2:** Paint the market with `tone` and `engraveTones` like `src/scenes/harbour.ts`: a covered hall at night, two stalls with striped awnings, hanging lanterns, crates, and an even floor under the creature. It never moves, so it is engraved once. On a narrow screen the floor stays under the creature.
- [ ] **Step 3:** Write the failing sound test beside the existing ones: each of the four new sounds makes a sound in the `effects` channel, is silent when "Game sounds" is off, and lasts under 1.2 seconds. Implement them. None may call the envelope's or the rope's sounds.
- [ ] **Step 4:** Run `npx playwright test sound engraving --project=desktop` Expected: PASS. Look at the place on desktop and phone size: nothing busy behind the letter, the creature stands on the floor.
- [ ] **Step 5: Commit** `feat: the market, with its own inks and sounds`

### Task 6: Night 3, the unknown word

**Files:** Create `src/ui/carry.ts`, `src/scenes/night3.ts`. Modify `content/night3.json`, `src/app/flow.ts`, `src/ui/ui.css`, `e2e/hands.ts`. Test `e2e/night3.spec.ts`.

**Interfaces:**
- Produces: `createCarry(o: { item: HTMLElement; targets: readonly HTMLElement[]; drop(target: number): void })` with `enable(on)`, `home(): Promise<void>`, `demonstrate(): void` and `destroy()`. Dragging, a tap on the item and then on a target, and Enter on both all end in `drop`. The demonstration repeats until the player touches the item, like in Night 1.
- Produces: `runNight3(o: { room; actor; seed; step: number; save(step: number): void; found(word: string): void; oldLetter: ReturnType<typeof createOldLetter>; known: boolean }): Promise<void>`. `known` is true when `ombeen` was found before.
- Produces in `e2e/hands.ts`: `atMarket(page, step = 0)`, like `atHarbour`, waiting for `.night3[data-busy="no"]`.

Texts for `content/night3.json`:

| Key | Text |
|---|---|
| `wanted` | This word is in tonight's mail too. |
| `shelf` | Put "ombe" on the shelf where it belongs. |
| `wrong` | That sounds wrong, so try another shelf. |
| `right` | That sounds right, but which of these words is it? |
| `feed` | Choose two letters, and it finds out by itself. |
| `shrug` | It is not sure yet, so swap a letter. |
| `sure` | It is sure: "ombe" keeps the same company as "{word}". |
| `reveal` | You found a word of the old letter. |
| `hintShelf1` / `2` / `3` | Listen to what it reads. / Boats come back from water. / Try the shelf with "{word}". |
| `hintFeed1` / `2` / `3` | A letter helps when it could also be about a word on the shelf. / This letter helps. / These two letters help. |

- [ ] **Step 1: Write the failing browser tests:**
  - the old letter opens first with `ombeen` marked, and closing it shows the market letter; with `known` it does not open by itself
  - dropping `ombe` on the food shelf makes the creature read the sentence with a food word, the word returns, and nothing else changes
  - on the water shelf the night goes on; the same by tap and by keyboard only
  - clues 0 and 2: "It is not sure yet", and the bar of the nearest word is below the mark; swapping both for 3 and 5: "sea"
  - "Let it eat" is disabled unless exactly two letters are chosen; two very fast presses feed it once
  - after "sure" the old letter shows **sea** with `-en` still open, the count says 1 of 12, and the save has `found: ['ombeen']`
  - reloading at every step comes back to that step
- [ ] **Step 2: Run** `npx playwright test night3 --project=desktop` Expected: FAIL.
- [ ] **Step 3: Implement.** Follow the shape of `runNight2`: `send`, `setBusy`, `newStep`, `goOn`, hints, the quiet timer with `showHabit`. The six clues are buttons with `aria-pressed`; a third choice replaces the older one. The creature eats both letters, then one bar for each shelf word grows to its `alike` score, with the limit as a mark and the number beside it. `flow.ts` opens the market (`room.goTo('market', paintMarket(room.corner))`), sets `sound.night(3)`, and gives Night 3 its way on.
- [ ] **Step 4: Run** `npx playwright test night3 flow --project=desktop --project=phone` Expected: PASS. **Step 5: Commit** `feat: Night 3, a word known by its company`

### Task 7: Night 3, the unfair shelf and the last page

**Files:** Create `src/ui/scales.ts`. Modify `src/scenes/night3.ts`, `content/night3.json`, `src/app/flow.ts`, `src/ui/ui.css`. Test `e2e/night3.spec.ts`.

**Interfaces:**
- Produces: `createScales(host: HTMLElement, jobs: readonly string[], press: (job: string) => void)` with `set(leans: Record<string, number>, level: number): void`. One small market scale per job, "she" on the left pan and "he" on the right. The pointer turns by the lean, a mark shows the level zone, and each scale has a name such as "doctor, leans to he" or "doctor, level".

Texts:

| Key | Text |
|---|---|
| `parcel` | "Returned. We asked for him, but the doctor is a woman." |
| `unfair` | Press a job to see which letters taught it that. |
| `level` | Feed it letters until all four scales are level. |
| `unmoved` | That letter changed almost nothing. |
| `levelled` | Now it asks who the doctor is, and the parcel arrives. |
| `hintLevel1` / `2` / `3` | Look at the scale that leans most. / It needs a letter about the {job}. / Feed it this letter. |
| `endCompany` | It learned **ombe** from the words around it. Language models learn words from their company too. |
| `endFair` | It was unfair because its letters were. That happens to models trained on real text as well. |
| `endOpen` | Five words of the old letter end in **-en**, and nobody knows why yet. |

- [ ] **Step 1: Write the failing browser tests:**
  - the parcel's line says "him" because `calls('doctor', [])` is `he`, and the four scales start as "leans to she", "leans to she", "leans to he", "leans to he"
  - pressing "doctor" shows its letters with `he` and `his` inked and underlined, and closing returns the focus
  - feeding pile letter 3 leaves every scale unlevel; letters 1, 2 and 4 level all four and the night goes on
  - a letter can be taken back, and with all six letters it passes as well
  - the last page shows the old letter, the three texts and the notebook button; the save is `{ night: 4, reached: 4, letter: 0 }`
  - `endOpen` is true: exactly five words of the island letter end in `en` (rule test in `tests/rules/old-letter.test.ts`)
- [ ] **Step 2: Run** `npx playwright test night3 --project=desktop` Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** The first letter shown for a job is the one from the diet. The six pile letters are buttons with `aria-pressed`, as in Task 6. The scales settle in half a second, or at once when calm.
- [ ] **Step 4: Run** `npx playwright test night3 --project=desktop --project=phone --project=webkit` Expected: PASS. **Step 5: Commit** `feat: Night 3, the unfair shelf`

### Task 8: The notebook page

**Files:** Create `training/notebook_snippets/night3.py`. Modify `content/notebook.json`, `src/ui/notebook.ts` (`Night` becomes `1 | 2 | 3`), `src/ui/ending.ts`, `src/app/flow.ts`. Test `tests/notebook.test.ts`, `e2e/notebook.spec.ts`.

The program, already tried with Python 3.13:

```python
from collections import Counter, defaultdict
from math import hypot, log

letters = """
The boats sailed on the river. The boats sailed on the sea.
The wind came from the sea. The ship sank in the sea.
We ate herring with butter. We ate bread with butter.
The soup was hot this evening. The soup was cold this evening.
The wind came from the ombe. The ship sank in the ombe.
""".lower().replace("\n", " ").split(".")

beside = defaultdict(Counter)
for words in map(str.split, letters):
    for i, word in enumerate(words):
        for o in words[max(i - 2, 0):i] + words[i + 1:i + 3]:
            beside[word][o] += 1
often = {w: sum(c.values()) for w, c in beside.items()}
every = sum(often.values())

def company(word):  # how surprising each neighbour is
    return {o: s for o, n in beside[word].items() if
            (s := log(n * every / often[word] / often[o])) > 0}

def alike(a, b):  # 1 is the same company, 0 is none
    a, b = company(a), company(b)
    dot = sum(a[w] * b[w] for w in a.keys() & b.keys())
    return dot / hypot(*a.values()) / hypot(*b.values())

for word in "ombe", "herring", "hot":
    near = [(alike(word, o), o) for o in beside if o != word]
    best = sorted(near, reverse=True)[:2]
    print(word, ", ".join(f"{o} {s:.2f}" for s, o in best))
```

`night3` in `content/notebook.json`: term "Word embeddings from company"; plain: "It counts which words stand within two places of each other. A pair weighs more when it is more surprising (**PMI**)." and "Two words are alike when they keep the same company (**cosine similarity**). That is why **hot** and **cold** come out as twins." and "**Bias** comes in the same way: if a job always stands near **he**, the numbers say so."; formula "weight(a, b) = max(0, log(together · all / (often(a) · often(b))))"; output: the three lines `ombe sea 0.84, sank 0.53`, `herring bread 1.00, with 0.55`, `hot cold 1.00, this 0.55`; tryNext "Add a letter where the tea is hot and the lake is cold, and see if they drift apart."; paper "Man is to Computer Programmer as Woman is to Homemaker? Debiasing Word Embeddings", Bolukbasi and others, 2016, `https://arxiv.org/abs/1607.06520`.

- [ ] **Step 1:** Extend the loops in `tests/notebook.test.ts` to Night 3, and add: the program uses more than four sentences of `night3.diet`. Run `npx vitest run tests/notebook` Expected: FAIL. **Step 2:** Add the page and the program. **Step 3:** Run it. Expected: PASS.
- [ ] **Step 4:** Open the paper's address and compare title, authors and year. The `tryNext` idea was tried: "The tea was hot. The lake was cold." brings "hot" and "cold" from 1.00 to 0.69.
- [ ] **Step 5: Commit** `feat: the notebook explains word neighbours`

### Task 9: The whole game, then the author plays

**Files:** Modify `e2e/full.spec.ts`, `e2e/axe.spec.ts`, `docs/SPEC.md`, `docs/STATE.md`, `docs/DECISIONS.md`, `docs/ARCHITECTURE.md` (folders).

- [ ] **Step 1:** `full.spec.ts` plays on through Night 3 with every ready-made creature. `axe.spec.ts` gets the opened old letter, the three steps of Night 3 and its last page.
- [ ] **Step 2:** Run `npm run check` and the whole browser suite in the background. Expected: exit code 0, 0 failed. Read the output, not only the exit code.
- [ ] **Step 3:** Play Night 3 once on desktop and phone size and look at every step. Check each sentence on screen against the code.
- [ ] **Step 4:** Update the docs: SPEC.md gets "Night 3 in detail" and the old letter, STATE.md what is built and what waits. Commit `docs: Night 3 is built`.
- [ ] **Step 5: Stop.** The author plays Night 3 on the local server. Ask only: was it clear what the old letter has to do with the night, was a step too long, and which sound or picture is wrong? The plan for Night 4 starts after that and after the author's yes to downloading the emails.
