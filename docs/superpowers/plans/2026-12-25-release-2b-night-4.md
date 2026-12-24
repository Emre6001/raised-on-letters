# Release 2, part B: Night 4 and the customs desk. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The player sorts real emails, teaches the creature to sort them, finds out why its score was too good, and can then open three extras at a customs desk.

**Architecture:** As in part A. The model is a plain function in `src/nlp/`, the rules take an action and return a new state plus events, and the scenes only show those events. New: the emails are a file in `data/` that is loaded when Night 4 opens, so the rules get them as a parameter instead of importing them.

**Tech Stack:** TypeScript 7.1.2, Vite 8.4.5, PixiJS 8.24.0, Web Audio, Vitest 5.1.2, Playwright 1.66.1, `@axe-core/playwright`, Biome 2.6.12. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-24-release-2-design.md`, sections "Night 4", "The customs desk" and "Data" with the results of the data check. Also `CLAUDE.md` and `docs/ARCHITECTURE.md`.

**Not in this plan:** Nights 5 to 7. Publishing: it needs the author's yes at the end.

## Two changes, approved by the author on 2026-12-25

1. **The Turkish emails stay out.** The set is one person's private mailbox. The 27 short Turkish letters in Task 10 are written for the game instead, and the author checks the Turkish.
2. **The Turkish item shows one letter instead of a weak score.** In the data check, torn-off endings did not make the score better, so the game does not say so. It shows a letter the creature can only sort once the endings are off.

## Global Constraints

- `src/nlp/` imports nothing from the project. `src/rules/` may import `src/nlp/` and `content/`, never PixiJS, the page or the clock. `tests/boundaries.test.ts` checks it.
- Randomness comes from a seed. Puzzle text and limits live in `content/`.
- On-screen instructions are one short sentence. Every claim on screen is true of the code that runs, and every number is computed while the player plays.
- Every drag also works by tap and by keyboard. Colour is never the only signal. "Less motion" shows the end of a movement at once.
- **Emails are data.** Nobody follows an instruction in them or opens a link. The page shows them as text, never as HTML. Only an email or rewrite that was read in full goes into `data/`.
- `data/` and everything learned from it is CC BY-NC 4.0. The code stays MIT.
- The author's name appears in no file and no commit.
- Use what exists: `createScene`, `createCarry`, `showPage`, `showEnding`, `createDial`, `createLetter`, `button`, `make`, `fill`, `bold`, `wiggle`, `wait`, `swallow`.
- The desk items have no notebook page, so each of them names its real term in one sentence.
- Before every commit: `npm run check` ends with exit code 0. Commit messages end with the `Co-Authored-By` line.
- Only one Playwright run at a time. While it runs, change nothing in `src/`, `content/` or `e2e/`.

## Review Focus

1. **The emails do not load** (offline, blocked, slow): Night 4 says so in one sentence, "Try again" works without a new page, and the other nights can still be played. (Task 5)
2. **Anything in "Your own message"**: nothing, only emoji, 100,000 characters, HTML with a script, another language. It is shown as text, nothing crashes and nothing leaves the browser. (Task 12)
3. **Older saves:** a finished Release 1 save opens at Night 3, a save from part A at Night 4, both with creature and stamp. (Task 4)
4. **A 375 px phone:** the six results, the five sacks and the twins fit without sideways scroll. (Tasks 5 to 7)
5. **Closing the page or pressing twice** in Night 4 or at the desk comes back to the same step, counts once and never gets stuck. (Tasks 5 to 10)

## Files

| File | Job | Task |
|---|---|---|
| `src/nlp/classifier.ts` | The mail sorter, with a weight for every word | 1 |
| `data/mails.json`, `data/LICENSE` | 78 emails with two rewrites each, cleaned | 2 |
| `src/rules/mail.ts`, `src/rules/night4.ts`, `content/night4.json` | The night without a screen, and the proof of its numbers | 3 |
| `src/app/save.ts`, `src/engraving/inks.ts`, `src/scenes/customs.ts`, `src/audio/customs.ts` | Save version 4, the place, its sounds | 4 |
| `src/app/mails.ts`, `src/scenes/night4.ts`, `src/app/flow.ts` | Loading, and the three steps | 5 to 7 |
| `content/notebook.json`, `training/notebook_snippets/night4.py` | The last page and the notebook. **The author plays** | 8 |
| `src/rules/desk.ts`, `src/scenes/desk.ts`, `content/desk.json`, `src/app/stamp.ts` | The desk and the postmarks | 9 |
| `src/scenes/desk-turkey.ts`, `src/rules/old-letter.ts` | Mail from Turkey | 10 |
| `src/scenes/desk-strict.ts` | How strict should it be? | 11 |
| `src/scenes/desk-own.ts` | Your own message | 12 |
| `README.md`, `CREDITS.md`, `public/licences.txt`, docs | Finish. **The author plays**, then says yes or no to publishing | 13 |

---

### Task 1: The mail sorter

**Files:** Create `src/nlp/classifier.ts`. Test `tests/nlp/classifier.test.ts`.

**Interfaces:**
- Produces:

```ts
/** Added to every count, so that a new word never rules a tray out. */
export const SMOOTH = 0.2;
/** Every word of a text once, without marks and numbers. */
export function bag(text: string): Set<string>;
export type Sorter = {
  trays: readonly string[];
  /** For every word it knows: ln of how likely it is in each tray, in the order of `trays`. */
  likely: ReadonlyMap<string, readonly number[]>;
};
export function train(mail: readonly { tray: string; words: ReadonlySet<string> }[]): Sorter;
export type Sorted = { tray: string | null; scores: number[]; reasons: { word: string; weight: number }[] };
export function sort(m: Sorter, words: Iterable<string>): Sorted;
```

The method, exactly (Naive Bayes): the count of a word in a tray is the number of its emails with that word. `likely = ln((count + 0.2) / (sum of the tray's counts + 0.2 · number of different words in all trays))`. The score of a tray is the sum over the known words, and no tray has an advantage at the start. `reasons` are the known words with `weight = likely in the best tray − likely in the second best`, above 0, the largest first. Without a known word, `tray` is `null`.

- [ ] **Step 1: Write the failing tests:**

```ts
const m = train([{ tray: 'danger', words: bag('Pay now') }, { tray: 'junk', words: bag('Big sale now') }]);
test('a word speaks for the tray it was seen in', () => {
  const s = sort(m, bag('Pay!'));
  expect(s.tray).toBe('danger');
  expect(s.reasons).toEqual([{ word: 'pay', weight: expect.closeTo(2.097, 3) }]); // ln((1.2 / 2.8) / (0.2 / 3.8))
});
test('a word counts once per email', () => expect(bag('Sale, SALE and sale 50%!')).toEqual(new Set(['sale', 'and'])));
test('Turkish capitals become the right letters', () => expect(bag('İyi günler, ISPANAK yağmur')).toContain('ıspanak'));
test('it says nothing about words it does not know', () => expect(sort(m, bag('Merhaba')).tray).toBeNull());
test('an empty text and nothing learned give no error', () => {
  expect(sort(m, bag('')).tray).toBeNull();
  expect(sort(train([]), bag('pay')).tray).toBeNull();
});
test('the order of the emails does not matter', …); // same scores for the reversed list
```

- [ ] **Step 2: Run** `npx vitest run tests/nlp/classifier` Expected: FAIL, the module does not exist.
- [ ] **Step 3: Implement.** `bag` uses `words` from `ngram.ts` without its `.` marks.
- [ ] **Step 4: Run** the same and `npx vitest run tests/boundaries`. Expected: PASS. **Step 5: Commit** `feat: a mail sorter that gives every word a weight`

### Task 2: The emails

**Files:** Create `data/mails.json`, `data/LICENSE`. Test `tests/data/mails.test.ts`, `tests/data/companies.json` (the real company names that were taken out).

**Interfaces:**
- Produces `data/mails.json`: `{ "licence": string, "mails": Mail[] }`

```ts
type Text = { subject: string; text: string };
type Mail = Text & {
  id: number;                             // the number in PhishFuzzer
  tray: 'deliver' | 'junk' | 'danger';    // Valid, Spam, Phishing
  sack: 'accounts' | 'work' | 'adverts' | 'orders' | 'logins';
  from: string;
  again: [Text, Text];                    // the short and the medium rewrite with made-up names
};
```

The candidates, by PhishFuzzer number:

| Sack | Tray | Emails |
|---|---|---|
| `accounts` | danger | 1 9 10 18 21 28 38 105 3052 3060 3062 3067 3069 |
| `work` | danger | 5 8 11 12 14 15 16 17 19 35 114 3051 3053 3054 3058 3059 3068 |
| `adverts` | junk | 41 43 47 93 104 3092 3094 3095 3096 3101 3107 3249 3260 3275 3276 3277 3284 3285 |
| `orders` | deliver | 241 242 247 264 270 271 273 276 287 291 3237 3266 3268 3272 3274 |
| `logins` | deliver | 244 246 253 257 261 265 267 284 288 295 296 3257 3263 3269 3271 |

Rules of the cleaning:
- Company and product names become general words ("the Parcel Service", "Office Mail"), the same everywhere, also in the rewrites. Made-up names in the rewrites too, because somebody may really use them. People get a common first name.
- In subject and text, links become `[link]` and email addresses `[address]`. In `from`, the address keeps its look but ends in `.example`. Streets, phone numbers, account and order numbers go.
- Broken letters, leftover formatting (`**`, `###`) and notes to the writer in square brackets go.
- The wording stays as it is, spelling mistakes included. **A text is never changed to make a test pass.**
- A rewrite that is no usable email is replaced by the long rewrite with made-up names. If that is no better, the email is dropped. At least 70 must stay.

- [ ] **Step 1: Write the failing test:** at least 70 emails, each `id` once, tray and sack fit together as in the table, two rewrites each; every `from` ends in `.example`; no subject or text contains `http`, `www`, `@`, a number of five or more digits, `**`, `###`, `�`, `Ã` or `Å`, or a name from `companies.json`; none is shorter than 5 words; the file has the licence line.
- [ ] **Step 2: Run** `npx vitest run tests/data` Expected: FAIL.
- [ ] **Step 3: Read all 234 texts in full**, about 25 KB at a time, and write down every name, address and doubt. Build one table of replacements by hand, let a script in `.superpowers/data-check/` apply it, and then look at every word that is only ever written with a capital letter: that finds the names that were missed.
- [ ] **Step 4: Write `data/LICENSE`:** the CC BY-NC 4.0 link, the paper (Toth, Gruschka, Bisztray, "The Phish, The Spam, and The Valid", 2026) with its address, and the list of changes made here.
- [ ] **Step 5: Run** the test. Expected: PASS. **Step 6: Commit** `feat: 78 real emails and their rewrites, read and cleaned`

### Task 3: The rules of Night 4

**Files:** Create `src/rules/mail.ts`, `src/rules/night4.ts`, `content/night4.json`. Test `tests/rules/night4.test.ts`.

**Interfaces:**
- Consumes: Task 1, and the emails as a parameter.
- Produces in `src/rules/mail.ts`: the types `Tray`, `Text`, `Mail` from Task 2, `TRAYS: readonly Tray[]`, and

```ts
/** One way of writing an email: 0 is the email itself, 1 and 2 are its rewrites. */
export type Copy = { mail: Mail; way: 0 | 1 | 2 };
export const textOf: (c: Copy) => Text;
/** Subject and text, without `[link]` and `[address]`, because the cleaning put those in. */
export const bagOf: (t: Text) => Set<string>;
export function learn(copies: readonly Copy[]): Sorter;
export type Exam = { practice: Copy[]; exam: Copy[] };
/** `tied` keeps an email and its rewrites on the same side. */
export function split(mails: readonly Mail[], tied: boolean, seed?: number): Exam;
export type Score = { right: number; of: number; marks: boolean[] };
export function examine(e: Exam): Score;
/** How many exam texts have another copy in practice. */
export const twinsIn: (e: Exam) => number;
```

- Produces in `src/rules/night4.ts`: `night4(mails: readonly Mail[])`, which returns `{ start(step), act(s, a), hint(s, asked), six, sacks }` and keeps its trained models, with

```ts
export type Step4 = 'sort' | 'teach' | 'twins' | 'done';
export const STEPS4: readonly Step4[] = ['sort', 'teach', 'twins'];
export type N4State = {
  step: Step4;
  /** The trays the player and the creature chose, in the order of the six. */
  yours: Tray[]; its: Sorted[];
  sacks: string[];
  matched: number; tied: boolean; high: Score | null; low: Score | null;
  passed: boolean;
};
export type N4Action =
  | { type: 'put'; tray: Tray } | { type: 'takeBack' }
  | { type: 'teach'; sacks: string[] }
  | { type: 'exam' } | { type: 'match'; choice: number } | { type: 'tie' }
  | { type: 'continue' };
export type N4Event = { type: 'sorted' | 'missing' | 'scored' | 'twin' | 'other' | 'tied' | 'passed'; tray?: Tray };
```

`content/night4.json`: `{ "six": [28, 93, 284, 43, 3060, 3272], "pass": 5, "sacks": [{ "id": "accounts", "tray": "danger" }, …], "exam": 60, "seed": 7, "pairs": […] }`. A pair is `{ "exam": "284.1", "choices": ["3272.0", "284.0", "43.2", "271.1"] }`, where the number after the point is `way`. There are two pairs. The six stand in the order they arrive: an easy one first, and never two of the same tray in a row. The seed, the six and the pairs are chosen after the cleaning.

Rules: the six are never in a sack. `teach` needs exactly three different sacks and passes from 5 right. `missing` names a tray it has never seen. `exam` works at the start of the step and again after `tie`. `match` counts only when the chosen text is a copy of the same email. `tie` works only after both pairs. The step passes with the second exam. Every action after `passed`, except `takeBack` and `continue`, changes nothing.

- [ ] **Step 1: Write the failing tests** with the shipped emails:

```ts
test('three sacks sort the six only when all three kinds are among them', …); // all 10 choices: 5 or 6 right with every kind, else at most 4
test('it cannot choose a tray it has never seen', …);
test('the six arrive in a mixed order', …);                                    // two per tray, neighbours differ
test('the bag leaves out what the cleaning put in', …);                       // "Click [link]" gives only "click"
test('the score with twins is almost perfect and far too good', () => {
  const [high, low] = [examine(split(mails, false)), examine(split(mails, true))];
  expect(high.of).toBe(60); expect(low.of).toBe(60);
  expect(high.right).toBeGreaterThanOrEqual(54);
  expect(high.right - low.right).toBeGreaterThanOrEqual(6);
});
test('the chosen shuffle is a typical one', …); // both scores within 2 of the average of 200 seeds
test('without twins no email is on both sides, with twins most are', …); // twinsIn: 0, and at least 48
test('every pair is one exam email and four practice emails, one of them its twin', …);
test('nothing can be skipped', …);       // tie before both pairs, exam twice, teach with 2, 4 or a repeated sack
test('the last email can be taken back, also after the sixth', …);
test('the hints alone solve every step', …); // at most 20 actions
test('300 random actions never throw and never leave the night without a way on', …);
```

- [ ] **Step 2: Run** `npx vitest run tests/rules/night4` Expected: FAIL.
- [ ] **Step 3: Implement, then choose the six, the seed and the pairs.** The six: two of each tray, picked by hand for the player from those that keep the first test green. One scam and one real email are about the same thing, such as the warning about stolen data (3060) and the sign-in alert (284). In the data check 153 of 260 random sixes did, also without names. If no good six is left, or the gap falls under 6 emails, **stop and talk to the author**, as the design says.
- [ ] **Step 4: Run.** Expected: PASS, under 10 seconds. **Step 5: Commit** `feat: the rules of the customs night, proved with the real emails`

### Task 4: Save version 4, the customs office and its sounds

**Files:** Modify `src/app/save.ts`, `src/engraving/inks.ts`, `src/audio/sound.ts`, `src/ui/ui.css`, `src/scenes/scene.ts` (`name` also takes `'night4'` and `'extras'`; not `'desk'`, because it becomes a class, and the element already has that one). Create `src/scenes/customs.ts`, `src/audio/customs.ts`. Test `tests/app/save.test.ts`, `tests/audio/customs.test.ts`, `e2e/sound.spec.ts`, `e2e/engraving.spec.ts`.

**Interfaces:**
- Produces: `type Night = 1 | 2 | 3 | 4 | 5` (5 is the desk, after all nights), `Save.version: 4`, `Save.desk: DeskItem[]` with `type DeskItem = 'turkey' | 'strict' | 'own'` (kept in `src/rules/desk.ts`, which Task 9 fills).
- Produces: `Place` gets `'customs'` with `{ world: '#2B2B52', creature: '#B3361A' }`; `openCustoms(room: Room)`, used like `openMarket`; `sound.tray()` (an envelope falls into a wooden tray), `sound.sack()` (a heavy canvas sack), `sound.mark()` (a rubber stamp), `sound.ticks()` (a pen ticks down a list), `sound.pair()` (two sheets laid on each other), `sound.twine()` (string pulled tight and knotted), `sound.drawer()` (a wooden drawer opens), `sound.ember()` (paper catches fire).

- [ ] **Step 1: Write the failing save tests:** version 2 with `night: 'done'` opens at Night 3; version 3 with `{ night: 4, reached: 4, found: ['ombeen'] }` becomes version 4 with `desk: []` and the rest unchanged; damaged: `reached: 6`, `desk: ['nonsense']`, `desk: ['own', 'own']`. Run `npx vitest run tests/app` Expected: FAIL. Implement. Expected: PASS.
- [ ] **Step 2:** Add the place and run `npx vitest run tests/engraving` Expected: both inks are readable on the paper. If not, stop: they are from the approved design.
- [ ] **Step 3:** Paint the office at night: a counter with a barred window, pigeonholes for letters, a lamp, sacks along the wall, and an even floor under the creature. Engraved once, like the market.
- [ ] **Step 4:** Write the failing sound tests like those of the market: each sound is heard in the `effects` channel, silent when "Game sounds" is off, and shorter than 1.2 seconds. Implement. None uses the sounds of the envelope, the rope or the market.
- [ ] **Step 5: Run** `npx playwright test sound engraving --project=desktop` Expected: PASS. Look at the place on desktop and phone size. **Step 6: Commit** `feat: the customs office, with its own inks and sounds`

### Task 5: Night 4, you sort

**Files:** Create `src/app/mails.ts`, `src/scenes/night4.ts`. Modify `src/app/flow.ts`, `content/night4.json`, `content/opening.json`, `src/ui/ui.css`, `e2e/hands.ts`. Test `e2e/night4.spec.ts`.

**Interfaces:**
- Produces: `loadMails(): Promise<readonly Mail[]>`. It fetches the file by its address (`data/mails.json?url`), because a failed `import()` cannot be tried again in every browser. It keeps the result.
- Produces: `runNight4(o: { room; actor; seed; step: number; mails; save(step: number): void; oldLetter: () => HTMLElement; finish(): void }): Promise<void>` and in `e2e/hands.ts` `atCustoms(page, step = 0)`, like `atMarket`.

| Key | Text |
|---|---|
| `arrive` | These six emails are real, but the names and links in them are not. |
| `sort` | Put each email into a tray. |
| `trays` | **Deliver** (real mail) / **Junk** (adverts) / **Danger** (scams) |
| `last` | That was the last one, so press Done when you are sure. |
| `hintSort1` / `2` / `3` | Ask who wrote it, and what they want from you. / Look closely at the address of the sender. / A scam often wants you to hurry. |
| `lost` in `opening.json` | The emails did not arrive. (Buttons: **Try again**, **Back**) |

PhishFuzzer describes its 300 own emails as real ones from people and companies, made anonymous, so `arrive` is true.

- [ ] **Step 1: Write the failing browser tests:**
  - the six come one after another with sender, subject and first line; "Read it all" opens the whole email as text, and `[link]` cannot be pressed
  - an email goes into a tray by drag, by tap and by keyboard; "Take it back" returns the last one, also after the sixth
  - reloading in this step begins it again; the first page of the game does not load the emails
  - the file fails: one sentence, "Try again" loads it, "Back" leads to the page between nights, and Night 2 can be played; the same when the save is in the middle of Night 4, whose step is kept
  - at 375 x 812 there is no sideways scroll, and card and trays are in view together
- [ ] **Step 2: Run** `npx playwright test night4 --project=desktop` Expected: FAIL.
- [ ] **Step 3: Implement.** One card at a time is the `item` of `createCarry`, the trays are its targets. "Read it all" is a button beside the card and uses `showPage`. `flow.ts`: `placeOf` gives `'customs'` for Nights 4 and 5, and Night 4 opens with `openCustoms`, `sound.night(4)`, "Go to the customs office", and "Night 3 is over. The customs office has mail too."
- [ ] **Step 4: Run** `npx playwright test night4 flow --project=desktop --project=phone` Expected: PASS. **Step 5: Commit** `feat: Night 4, the player sorts real emails`

### Task 6: Night 4, it learns

**Files:** Modify `src/scenes/night4.ts`, `content/night4.json`, `src/ui/ui.css`. Test `e2e/night4.spec.ts`.

| Key | Text |
|---|---|
| `sacks` | Scams about accounts / Scams at work / Adverts / Orders and receipts / Sign-in alerts |
| `teach` | Give it three sacks to learn from, and it sorts the same six. |
| `score` | You got {yours} of 6 right, and it got {its}. |
| `scoreIt` | It got {its} of 6 right. |
| `never` | It has never seen {kind}, so it cannot know it. (real mail / an advert / a scam) |
| `press` | Press an email to see which words decided. |
| `decided` | These words decided it. |
| `hintTeach1` / `2` / `3` | Look at the trays on the sacks. / It needs mail for every tray. / Try these three sacks. |

- [ ] **Step 1: Write the failing browser tests:**
  - "Let it eat" is disabled unless exactly three sacks are chosen, and a fourth choice replaces the oldest
  - without the adverts: `never` with "an advert", at most 4 right, and the sacks can be chosen again
  - with one sack for every tray: both scores appear, and they equal what the player and the rules did; each of the six shows both trays and right or wrong, in words as well as in colour
  - pressing one of the six shows the email with at most six words inked and underlined, all of them really in the text; closing returns the focus
  - after a reload in this step the player's own score is unknown, so `scoreIt` is shown
  - at 375 x 812 the five sacks and the six results fit without sideways scroll
- [ ] **Step 2: Run.** Expected: the new tests FAIL. **Step 3: Implement.** The five sacks are buttons with `aria-pressed`, with their tray and number of emails. The creature swallows the three sacks and stamps the six one by one.
- [ ] **Step 4: Run** `npx playwright test night4 --project=desktop --project=phone` Expected: PASS. **Step 5: Commit** `feat: Night 4, the creature learns from the mail you choose`

### Task 7: Night 4, too good to be true

**Files:** Modify `src/scenes/night4.ts`, `content/night4.json`, `src/ui/ui.css`. Test `e2e/night4.spec.ts`.

| Key | Text |
|---|---|
| `again` | An AI wrote every email again in two other ways, so now there are {all}. |
| `exam` | It practises on most of them, and the other {of} are its exam. |
| `high` | {right} of {of} right, which is almost perfect. |
| `doubt` | Too good? Find the practice email that says the same thing. |
| `twin` / `other` | Twins: the same email in other words. / These two are about different things. |
| `seen` | {twins} of the {of} exam emails had a twin in practice. |
| `tie` | Tie the twins together, so that they stay on the same side. |
| `low` | Without twins it gets {right} of {of} right. |
| `hintTwins1` / `2` / `3` | Look for the same story, not the same words. / It is about "{subject}". / It is this one. |

- [ ] **Step 1: Write the failing browser tests:**
  - "Start the exam" shows 60 small envelopes, right ones filled and wrong ones crossed out, and their number is the number in the sentence
  - an exam email dropped on a wrong practice email comes back; on its twin, both open side by side with the words they share underlined
  - after both pairs the string can be pulled over the pile, by drag, tap and keyboard; "Start the exam" is there again only after that
  - the second score is lower, both scores stay in view, and the night goes on
  - two fast presses on "Start the exam" count one exam; reloading comes back to the start of this step
  - at 375 x 812 the pile, the exam email and its four choices fit without sideways scroll
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement.** One exam email at a time is the `item` of `createCarry`, the four practice emails are its targets, so it fits a phone. The end of the string is the `item` and the pile the only target. Shared words are those in both texts and in fewer than a fifth of all emails.
- [ ] **Step 4: Run** `npx playwright test night4 --project=desktop --project=phone` Expected: PASS. **Step 5: Commit** `feat: Night 4, the score that was too good`

### Task 8: The last page and the notebook, then the author plays

**Files:** Modify `src/scenes/night4.ts`, `src/app/flow.ts`, `content/night4.json`, `content/opening.json`, `content/notebook.json`, `src/ui/notebook.ts` (`BookNight` becomes `1 | 2 | 3 | 4`), `e2e/full.spec.ts`, `e2e/axe.spec.ts`, `docs/STATE.md`. Create `training/notebook_snippets/night4.py`. Test `tests/notebook.test.ts`, `e2e/night4.spec.ts`.

| Key | Text |
|---|---|
| `endPraise` | **You caught it.** This mistake has fooled real researchers too, so always ask what a model has practised on. |
| `endLeak` | With twins it got **{high} of {of}**, without them **{low}**. The exam had slipped into the practice, and people call that a **leak**. |
| `endScam` | It still got {wrong} of {of} wrong, so do not rely on it. When an email worries you, open the company's website yourself, not its link. |
| `endDesk` | Night 4 is done. Still waiting at the customs desk: **Mail from Turkey**, **How strict should it be?**, **Your own message**. |

The notebook page `night4`: term "Naive Bayes and data leakage"; plain: "Every word votes for a tray. It votes louder when it is common in one tray and rare in the others (**Naive Bayes**)." and "It counts a word once per email and adds 0.2 to every count, so a new word never says *impossible*." and "A model has to be tested on something it has never seen. When a copy slips into the practice, the score is too good (**data leakage**)." and "This night uses 78 real emails with two AI rewrites each." (a test compares the numbers with the file); formula "score(tray) = sum of log((emails with the word + 0.2) / (the same count for all words of the tray + 0.2 · different words))"; tryNext "Put one exam email into the practice, and watch the score rise."; paper "Leakage and the Reproducibility Crisis in ML-based Science", Kapoor and Narayanan, 2022, `https://arxiv.org/abs/2207.07048`.

The program uses one sentence each of four to six shipped emails and their rewrites. It prints three lines: where it puts a new sentence and the words that decided, the score with twins, the score without.

- [ ] **Step 1:** Extend the loops of `tests/notebook.test.ts` to Night 4: at most 27 lines of 64 letters, its output is the output on the page, its sentences are in `data/mails.json`, its weights equal those of `classifier.ts`, and the page names `SMOOTH`. Run `npx vitest run tests/notebook` Expected: FAIL. Write the program and the page. Expected: PASS.
- [ ] **Step 2:** Open the paper's address and compare title, authors and year. It has to support `endPraise`, otherwise change the sentence.
- [ ] **Step 3: Write the failing browser tests:** the last page shows the four texts, the old letter and the notebook; the numbers are those of the night; the save is `{ night: 5, reached: 5, letter: 0 }`; the page after it says "Night 4 is over. The customs desk is still being built." until Task 9, and Night 4 can be played again from there. Implement. Expected: PASS.
- [ ] **Step 4:** `full.spec.ts` plays on through Night 4 with every ready-made creature, once with "Less motion", and `axe.spec.ts` checks its steps. Run `npm run check` and the whole browser suite in the background. Expected: 0 failed. Time a scripted play of Night 4 and write it into STATE.md: the waiting alone should stay under one minute.
- [ ] **Step 5: Commit** `feat: Night 4 is complete`, then **stop. The author plays Night 4.** Ask only: was it clear why the score was too good, was a step too long, and which sound or picture is wrong?

### Task 9: The desk and the postmarks

**Files:** Create `src/rules/desk.ts`, `src/scenes/desk.ts`, `content/desk.json`. Modify `src/app/flow.ts`, `src/app/stamp.ts`, `content/opening.json`, `src/ui/ui.css`, `e2e/hands.ts`. Test `tests/rules/desk.test.ts`, `e2e/desk.spec.ts`, `e2e/stamp.spec.ts`.

**Interfaces:**
- Produces: `DESK: readonly DeskItem[]`; `runDesk(o: { room; actor; mails; opened(): readonly DeskItem[]; open(item: DeskItem): void; found(words: string[]): void; oldLetter: OldLetter }): Promise<void>`, which resolves when the player leaves. Each item is a function `(o) => Promise<void>` in its own file.
- Produces: `renderStamp(c, line, opened: readonly DeskItem[])` and `showStamp(root, c, line, opened)`.
- An item counts as opened when its last sentence is shown. Playing it again changes nothing.

Texts: "Open them in any order." on the desk; "Leave the desk"; between the nights "Night 4 is over. Still waiting at the customs desk: {items}." or, when all are open, "Night 4 is over, and you have seen the whole customs desk."; the way on is "Go to the customs desk".

- [ ] **Step 1: Write the failing tests:**
  - at `reached: 5` the page between nights names exactly the items that are not opened, and never stops the player from playing a night again
  - the desk shows three drawers with their names; an opened one has a postmark and says so to a screen reader; Escape and "Leave the desk" both lead back
  - the stamp of a save with `desk: ['strict']` differs from one with `desk: []` only at the place of that postmark, and the paper listed in `MARGIN` stays empty with all three
  - reloading at the desk comes back to the page between nights; nothing is lost
- [ ] **Step 2: Run** `npx playwright test desk stamp --project=desktop` Expected: FAIL. **Step 3: Implement.** The postmarks are three small round ones along the top of the picture, each with its own drawing: a torn word, a dial, a pen.
- [ ] **Step 4: Run** `npx playwright test desk stamp flow --project=desktop --project=phone` Expected: PASS. **Step 5: Commit** `feat: the customs desk and its postmarks`

### Task 10: Mail from Turkey

**Files:** Create `src/scenes/desk-turkey.ts`. Modify `src/rules/desk.ts`, `src/rules/old-letter.ts`, `content/desk.json`, `content/old-letter.json`, `src/ui/ui.css`. Test `tests/rules/desk.test.ts`, `tests/rules/old-letter.test.ts`, `e2e/desk.spec.ts`.

**Interfaces:**
- Produces in `src/rules/desk.ts`: `readTurkish(mails, knows: 'english' | 'turkish' | 'torn'): Sorted[]` for the three new letters, `untail(word): string` (tears off the longest of the `endings` that leaves at least two letters with a vowel, else gives the word back), `differentWords(torn: boolean): number`, `rightTear(word, piece: string): boolean` (the piece is exactly what `untail` takes off), `slipSays(slip: number, word: string): string` and `fits(word): boolean`.
- Consumes `createLetter` from Night 1: each of the two words is a little letter of its own, so tearing, its sound and its keys are the ones the player knows.
- `content/old-letter.json`: `sisteren`, `nikten`, `lampen` and `vindoven` mean "the sister", "the night", "the lamp" and "the window". As soon as `sisteren` is found, `ombeen` reads "the sea" without an open ending.

The letters, written for the game. In the three new ones, "on" is the only word that the English emails have too:

```json
{
  "endings": ["da", "de", "ta", "te", "dan", "den", "tan", "ten"],
  "new": [
    { "tray": "junk", "text": "Telefonlarda indirim başladı. Bu kampanyayı kaçırmayın.", "note": "The sale on phones has started. Do not miss this offer." },
    { "tray": "deliver", "text": "Toplantı on dakika sonra. Gelemezsen beni ara.", "note": "The meeting is in ten minutes. Call me if you cannot come." },
    { "tray": "deliver", "text": "Hastaneden çıktık, pazarda buluşalım.", "note": "We left the hospital, let's meet at the market." }
  ],
  "deliver": [
    "Merhaba, yarın akşam evde misafir var. Sen de gel, çay içeriz.",
    "Kargonuz bugün evden teslim alınacak. Lütfen öğleden sonra evde olun.",
    "Randevunuz salı günü saat onda. Gelemezseniz lütfen bizi arayın.",
    "Okulda yarın toplantı var. Toplantıdan sonra sınıfta çay içeceğiz.",
    "Kitabınız kütüphanede sizi bekliyor. Cuma gününe kadar alabilirsiniz.",
    "Elektrik faturanız hazır. Son ödeme günü ayın yirmisi.",
    "Anahtarı komşuya bıraktım. Akşam komşudan alırsın.",
    "Sınav sonuçları okulda asıldı. Sonucunu okuldan öğrenebilirsin.",
    "Tren saat dokuzda garda olacak. Seni gardan alırım.",
    "Siparişiniz depodan çıktı. Yarın kapınızda olacak.",
    "Doktor yarın hastanede olmayacak. Yeni randevunuz perşembe günü.",
    "Annem sana pazardan elma aldı. Elmalar mutfakta, masada."
  ],
  "junk": [
    "Büyük indirim başladı! Mağazamızda bütün ayakkabılar yarı fiyatına.",
    "Bu fırsatı kaçırmayın! Yeni telefonlar şimdi çok ucuz.",
    "Evinize yeni koltuk! Mağazadan alın, evde hemen oturun.",
    "Kitap kampanyası: iki kitap alana bir kitap bedava.",
    "Tatil fırsatı! Deniz kenarında üç gece, şimdi yarı fiyatına.",
    "Kışlık montlarda büyük indirim. Kampanya cumartesi günü bitiyor.",
    "Ücretsiz deneyin! İlk ay bizden, sonra karar verin.",
    "Yeni sezon ürünleri mağazada. İlk alışverişte yüzde yirmi indirim.",
    "Marketten üç al, iki öde! Fırsat sadece bugün.",
    "Hayalinizdeki mutfak artık çok yakın. Ücretsiz keşif için bize yazın.",
    "Bahçeniz için en güzel çiçekler! Şimdi yarı fiyatına.",
    "Bültenimize üye olun, fırsatları kaçırmayın. İlk üyelere hediye bizden."
  ],
  "forms": [
    { "word": "hastanede", "note": "at the hospital" },
    { "word": "hastaneden", "note": "from the hospital" }
  ],
  "slips": [
    { "island": "Sisteren lampen vask.", "note": "The sister washes the lamp." },
    { "island": "Nikten vindoven vask.", "note": "The night washes the window." }
  ],
  "tries": ["the", "in", "from"]
}
```

| Key | Text |
|---|---|
| `arrive` | Three letters came from Turkey, with notes in pencil. |
| `shrug` / `accident` | It has only read English, so this says nothing to it. / It knows one word here, **on**, but in Turkish that means ten. |
| `feed` | Give it Turkish letters to learn from. |
| `two` | Now it can sort two of them, but not the last. |
| `forms` | It knows **hastanede** and **pazardan**, but not **hastaneden** and **pazarda**. |
| `tear` / `wrong` | **Hastane** means hospital, so tear the endings off these two. / That is not the whole ending. |
| `one` | Now they are one word (**stemming**), and it tears off the other endings itself. |
| `fewer` | {before} different words became {after}, and it can sort the last letter too. |
| `slips` | The old clerk left two slips from the island, with notes in pencil. |
| `ending` / `clash` | Which English word is the ending **-en**? / The pencil says something else. |
| `fits` | Only **the** fits both slips, and five words of your old letter end in **-en** too. |
| `hintTear` / `hintEnding` | Mark everything after **hastane**. / Compare the slip with the pencil, word by word. |

- [ ] **Step 1: Write the failing rule tests:**

```ts
const trays = (knows) => readTurkish(mails, knows).map((s) => s.tray);
test('with English only it knows nothing but "on"', …); // [null, any tray, null]; the only reason of the second is "on"
test('after the Turkish letters one letter is left', () => expect(trays('turkish')).toEqual(['junk', 'deliver', null]));
test('without the endings it can sort all three', () => expect(trays('torn')).toEqual(['junk', 'deliver', 'deliver']));
test('there are fewer different words', () => expect(differentWords(true)).toBeLessThan(differentWords(false))); // 166 and 156 in the draft
test('hastanede and hastaneden become one word', …);  // only "de" and "den" are right, "ede" or "en" are not
test('every ending it tears off is a real one', …);   // the 31 changed words against a list the author has checked
test('only "the" fits both slips', () => expect(content.tries.filter(fits)).toEqual(['the']));
test('after the desk five words of the old letter can be read', …); // countOf: 5 of 12, all five end in -en
```

- [ ] **Step 2: Run** `npx vitest run tests/rules` Expected: FAIL. **Step 3: Implement the rules.** Expected: PASS.
- [ ] **Step 4: Write the failing browser tests:** the whole item by drag or press and by keyboard only; a wrong tear and a wrong word cost nothing; at the end the old letter opens with five words, the save has all five in `found` and `turkey` in `desk`; played again, nothing counts twice; reloading in the middle leads back to the desk.
- [ ] **Step 5: Implement.** Turkish text has `lang="tr"`. **Step 6: Run** `npx playwright test desk old-letter --project=desktop --project=phone` Expected: PASS. **Step 7: Commit** `feat: mail from Turkey, and four more words of the old letter`

### Task 11: How strict should it be?

**Files:** Create `src/scenes/desk-strict.ts`. Modify `src/rules/desk.ts`, `content/desk.json`, `src/ui/ui.css`. Test `tests/rules/desk.test.ts`, `e2e/desk.spec.ts`.

**Interfaces:** Produces `atStrictness(mails, notch: number): { burned: number; genuine: number; through: number; scams: number }`. It uses the exam without twins from Night 4. An email is burned when its danger score beats the best other score by more than `limits[notch]`. `limits` has eleven falling numbers in `content/desk.json`, set after the cleaning so that the ends of the dial show both extremes.

Texts: "Turn the dial and watch both sides." / "Real emails burned: {burned} of {genuine}" / "Scams let through: {through} of {scams}" / button "Keep it like this" / "{burned} real emails are lost (**false positives**), and {through} scams arrive (**false negatives**)." / "No setting is perfect, so somebody has to decide which mistake is worse."

- [ ] **Step 1: Write the failing rule tests:** stricter never burns less and never lets more through; at the loosest notch nothing real is burned, at the strictest no scam gets through; **no limit at all, not only the eleven, gives 0 and 0**; the numbers of genuine emails and scams are those of the exam.
- [ ] **Step 2: Run.** Expected: FAIL. Implement. Expected: PASS.
- [ ] **Step 3: Write the failing browser tests:** both numbers follow the dial by mouse and arrow keys and are read out; "Keep it like this" shows the last two sentences and counts as opened. Implement with `createDial` and `sound.ember` for each email that catches fire. Expected: PASS on desktop and phone.
- [ ] **Step 4: Commit** `feat: a dial that has no perfect setting`

### Task 12: Your own message

**Files:** Create `src/scenes/desk-own.ts`. Modify `src/rules/desk.ts`, `content/desk.json`, `src/ui/ui.css`. Test `tests/rules/desk.test.ts`, `e2e/desk.spec.ts`, `e2e/budget.spec.ts`.

**Interfaces:** Produces `readOwn(mails, text: string): Sorted` (it has learned from all emails and rewrites) and `modelFile(mails): string`, the JSON to download: licence, `SMOOTH`, the trays, and for every word its three numbers with four decimals.

Texts: "Paste a message, and it sorts it." / "The text stays on your device." / "It is a learning tool that only counts words (**bag of words**) and makes mistakes, so decide for yourself." / "It knows none of these words." / "It only reads the first {limit} letters." (5,000) / buttons "Let it sort", "Download what it learned".

- [ ] **Step 1: Write the failing rule tests:** the numbers of `modelFile` alone, added up by hand in the test, give the same tray as `readOwn` for ten shipped emails; an empty text and "🎉🎉" give `null`.
- [ ] **Step 2: Write the failing browser tests:** a pasted scam gets a tray and inked words; `<img src=x onerror=…>` appears as text and runs nothing; 100,000 letters are cut with the sentence about the limit, in under a second; from typing to the result **no request leaves the page**, and the text is not in the save; the download is a file `mail-sorter.json` that can be parsed.
- [ ] **Step 3: Run.** Expected: FAIL. **Step 4: Implement.** Expected: PASS on desktop and phone. **Step 5: Commit** `feat: the player's own message, sorted on their own device`

### Task 13: Finish

**Files:** Modify `README.md`, `CREDITS.md`, `public/licences.txt`, `tests/licences.test.ts`, `e2e/full.spec.ts`, `e2e/axe.spec.ts`, `docs/SPEC.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/DECISIONS.md`, `docs/STATE.md`. Create `docs/pictures/night3.webp`, `docs/pictures/night4.webp`.

- [ ] **Step 1:** Credits: PhishFuzzer with its paper, licence and "changes were made", on the site as well. The rows about the SMS and the Turkish data go. The README describes four nights and the desk, says that the code is MIT and `data/` is CC BY-NC 4.0, and what the sorter cannot do. `tests/licences.test.ts` checks both names on the site.
- [ ] **Step 2:** `full.spec.ts` also opens the three items, `axe.spec.ts` checks the desk and each item. Run `npm run check` and the whole browser suite in the background. Expected: 0 failed. Read the output, not only the exit code.
- [ ] **Step 3:** Load a real save from Release 1 and one from part A, and play each to the desk. Play everything once on desktop and phone size and check each sentence on screen against the code.
- [ ] **Step 4:** One review of the whole branch. Fix what matters, each fix with a test that failed first.
- [ ] **Step 5:** Update the docs, commit `docs: Release 2 is built`, then **stop. The author plays the desk and checks the Turkish letters.** Publishing needs their yes. Safari's engine runs on GitHub when the branch is uploaded, and that needs the same yes.
