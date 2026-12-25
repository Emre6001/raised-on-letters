import { expect, type Locator, type Page } from '@playwright/test';
import night4 from '../content/night4.json' with { type: 'json' };
import type { Save } from '../src/app/save';
import type { SavedCreature } from '../src/creature/creature';
import { drag, middle, tearByDragging, watchErrors } from './helpers';

/** It knows "ing" from the king letter. These three come from the boat letter. */
export const GOOD = ['boat', 'house', 'keep'];
export const TRAP = ['boatkeeper', 'housekeeper', 'houseboat'];

export const QUARREL: SavedCreature = {
  name: 'Quarrel',
  about: 'Quarrel has two heads and two opinions. Quarrel likes storms and cake.',
  card: 'risk',
  quirk: 'risk',
  readymade: 'quarrel',
};

/** Starts after the story, with a creature already chosen. Later reloads keep what was played. */
export const withQuarrel = (page: Page) =>
  page.addInitScript((creature) => {
    if (sessionStorage.begun) return;
    sessionStorage.begun = 'yes';
    const save = { version: 2, seed: 5, creature, night: 1, letter: 0, pieces: [] };
    const rest = { eaten: [creature.about], bestLine: '', calm: null };
    const sound = { voices: true, effects: true, music: true };
    localStorage['raised-on-letters'] = JSON.stringify({ ...save, ...rest, sound });
  }, QUARREL);

/** Less motion, and pauses that are twelve times shorter. */
export async function hurry(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const original = window.setTimeout;
    window.setTimeout = ((fn: TimerHandler, ms = 0, ...rest: unknown[]) =>
      original(fn, ms / 12, ...rest)) as typeof window.setTimeout;
  });
  // Messages pass quickly here, so every one is written down
  await page.addInitScript(() => {
    const heard: string[] = [];
    Object.assign(window, { heard });
    new MutationObserver(() => {
      const now = document.querySelector('.message')?.textContent ?? '';
      if (now && heard.at(-1) !== now) heard.push(now);
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
}

/** Plays with real input, but without the pauses that are there for reading. */
export async function open(page: Page) {
  const errors = watchErrors(page);
  await hurry(page);
  await withQuarrel(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(message(page)).toContainText('Drag across');
  return errors;
}
export const message = (page: Page) => page.locator('.message');
export const heard = (page: Page) =>
  expect.poll(() =>
    page.evaluate(() => (window as unknown as { heard: string[] }).heard.join(' ')),
  );
export const eat = (page: Page) => page.getByRole('button', { name: 'Let it eat' });
export const hint = (page: Page) => page.getByRole('button', { name: 'Hint' });
export const pocket = (page: Page, piece: string) =>
  page.getByRole('button', { name: new RegExp(`^Put back ${piece}\\b`) });
export const letter = (page: Page, text: string) =>
  page.getByRole('paragraph').filter({ hasText: text });

export type Hands = {
  open(): Promise<void>;
  tear(piece: string): Promise<void>;
  drop(piece: string): Promise<void>;
  eat(): Promise<void>;
};
export const byHand = (page: Page, touch: boolean): Hands => ({
  open: () => page.locator('.envelope').click(),
  tear: async (piece) => {
    await tearByDragging(page, piece, touch);
    await expect(pocket(page, piece)).toBeEnabled();
  },
  drop: async (piece) => {
    await pocket(page, piece).click();
    await expect(pocket(page, piece)).toHaveCount(0);
  },
  eat: () => eat(page).click(),
});
export const byKeys = (page: Page): Hands => {
  const press = async (key: string, times = 1) => {
    for (let i = 0; i < times; i++) await page.keyboard.press(key);
  };
  const tabTo = async (what: ReturnType<typeof eat>) => {
    for (let i = 0; i < 24; i++) {
      if (await what.evaluate((e) => e === document.activeElement)) return;
      await press('Tab');
    }
    throw new Error('Cannot be reached with Tab');
  };
  return {
    open: async () => {
      await expect(page.locator('.envelope')).toBeVisible();
      await tabTo(page.locator('.envelope'));
      await press('Enter');
    },
    tear: async (piece) => {
      await tabTo(page.locator('.words'));
      const words = await page.locator('.word').allTextContents();
      const word = words.findIndex((w) => w.toLowerCase().includes(piece));
      await press('ArrowUp', words.length);
      await press('ArrowDown', word);
      await press('ArrowRight', (words[word] as string).toLowerCase().indexOf(piece));
      await press('Shift+ArrowRight', piece.length - 1);
      await press('Enter');
      await expect(pocket(page, piece)).toBeEnabled();
    },
    drop: async (piece) => {
      await tabTo(pocket(page, piece));
      await press('Enter');
      await expect(pocket(page, piece)).toHaveCount(0);
    },
    eat: async () => {
      await tabTo(eat(page));
      await press('Enter');
    },
  };
};

export async function scrap(page: Page, touch: boolean) {
  await tearByDragging(page, 'house', touch);
  await expect(page.locator('.envelope')).toBeVisible();
}

/** Opens the next envelope and waits until the letter can be used. */
export async function next(page: Page, hands: Hands, text: string) {
  await expect(page.locator('.envelope')).toBeVisible();
  await hands.open();
  await expect(letter(page, text)).toBeAttached();
  await expect(eat(page)).toBeEnabled();
}

/** Picks a ready-made creature in the maker. */
export const chooseQuarrel = (page: Page) => chooseReadymade(page, 'Quarrel');
export async function chooseReadymade(page: Page, name: string) {
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).press('Enter');
  await page.getByRole('button', { name: 'Keep it' }).press('Enter');
  await page.getByRole('button', { name: 'Start Night 1' }).press('Enter');
}

/** Out of the bag, its first words come from the note about it. */
export async function climbsOut(page: Page) {
  const note = /^((quarrel|has|two|heads|and|opinions|likes|storms|cake) ?)+$/i;
  await expect(page.locator('.corner .says', { hasText: note })).toBeVisible();
}

export async function upToPractice(page: Page, hands: Hands) {
  await next(page, hands, 'The king is singing');
  await hands.tear('ing');
  await hands.eat();
  await next(page, hands, 'The boatkeeper');
}

export async function toTheEnd(page: Page, hands: Hands, isQuarrel = true) {
  await upToPractice(page, hands);
  for (const piece of GOOD) await hands.tear(piece);
  await expect(page.getByText('tokens')).toHaveCount(0);
  await hands.eat();
  if (isQuarrel) await climbsOut(page);
  await next(page, hands, 'The beekeeper');
  const wax = await message(page).textContent();
  await expect(page.locator('.mark')).toHaveText('Do not tear');
  await expect(page.getByText('tokens')).toHaveCount(0);
  await hands.eat();
  await heard(page).toContain('tokens');
  await expect(page.locator('.envelope')).toBeVisible();
  await hands.open();
  await expect(page.locator('.mark')).toHaveText('Unknown language');
  await expect(eat(page)).toBeEnabled();
  expect(await message(page).textContent()).not.toBe(wax);
  await hands.eat();
}

/** Begins with this save, once. Loading the page again keeps what happened since. */
export async function startFrom(page: Page, given: Partial<Save>, address = '/') {
  await page.addInitScript(
    ({ creature, given }) => {
      const start = JSON.stringify(given);
      if (sessionStorage.begun === start) return;
      sessionStorage.begun = start;
      localStorage['raised-on-letters'] = JSON.stringify({
        version: 4,
        seed: 5,
        creature: { ...creature, card: 'none', quirk: 'steady' },
        pieces: ['boat', 'ing'],
        eaten: [creature.about],
        bestLine: '',
        found: [],
        desk: [],
        sound: { voices: true, effects: true, music: true },
        calm: null,
        ...given,
      });
    },
    { creature: QUARREL, given },
  );
  await page.goto(address);
}

/** Starts Night 2 with Quarrel, at a step: 0 ropes, 1 old letter, 2 new letter, 3 storm. */
export async function atHarbour(page: Page, step = 0) {
  const errors = watchErrors(page);
  await startFrom(page, { night: 2, reached: 2, letter: step });
  await press(page, step ? 'Continue' : 'Go to the harbour');
  await expect(page.locator('.night2[data-busy="no"]')).toBeAttached({ timeout: 10_000 });
  return errors;
}

/** Starts Night 3 with Quarrel, at a step: 0 shelf, 1 two letters, 2 unfair shelf. */
export async function atMarket(page: Page, step = 0, found: string[] = step > 1 ? ['ombeen'] : []) {
  const errors = watchErrors(page);
  await startFrom(page, { ...AFTER_NIGHT_2, letter: step, found });
  await press(page, step ? 'Continue' : 'Go to the market');
  if (!step && !found.length) await press(page, 'Close');
  await expect(page.locator('.night3[data-busy="no"]')).toBeAttached({ timeout: 10_000 });
  return errors;
}

/** Starts Night 4 with Quarrel, at a step: 0 six emails, 1 three sacks, 2 the exam. */
export async function atCustoms(page: Page, step = 0) {
  const errors = watchErrors(page);
  await startFrom(page, { ...AFTER_NIGHT_3, letter: step });
  await press(page, step ? 'Continue' : 'Go to the customs office');
  await expect(page.locator('.night4[data-busy="no"]')).toBeAttached({ timeout: 15_000 });
  return errors;
}

/** Goes to the customs desk with Quarrel. `desk` is what is opened already. */
export async function atDesk(page: Page, desk: Save['desk'] = []) {
  const errors = watchErrors(page);
  await startFrom(page, { ...AFTER_NIGHT_4, desk });
  await press(page, 'Go to the customs desk');
  await expect(page.locator('.extras[data-busy="no"]')).toBeAttached({ timeout: 15_000 });
  return errors;
}

/** Changes what the browser kept. It counts from the next time the page is opened. */
export const change = (page: Page, change: Partial<Save>) =>
  page.evaluate((change) => {
    const key = 'raised-on-letters';
    localStorage[key] = JSON.stringify({ ...JSON.parse(localStorage[key]), ...change });
  }, change);
/** The page after Night 2. */
export const AFTER_NIGHT_2 = {
  night: 3,
  reached: 3,
  letter: 0,
  bestLine: 'the boat is late',
} as const;

/** The page after Night 3. */
export const AFTER_NIGHT_3: Partial<Save> = {
  ...AFTER_NIGHT_2,
  night: 4,
  reached: 4,
  found: ['ombeen'],
};

/** The page after Night 4. */
export const AFTER_NIGHT_4: Partial<Save> = { ...AFTER_NIGHT_3, night: 5, reached: 5 };

export const press = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).click();

export const saved = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('raised-on-letters') ?? 'null') as Save);

export async function dragBetween(page: Page, from: Locator, to: Locator, touch: boolean) {
  const release = await drag(page, await spot(from), await spot(to), touch);
  await release();
}

/** Where something is right now. Words in the water never hold still, so nothing waits for that. */
export async function spot(target: Locator) {
  await target.waitFor();
  return target.evaluate((e) => {
    e.scrollIntoView({ block: 'nearest' });
    const { left, top, width, height } = e.getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2 };
  });
}

/** Lets it write, and waits until it has finished. */
export async function write(page: Page, button = 'Let it write') {
  await press(page, button);
  await expect(page.locator('.night2[data-busy="no"]')).toBeAttached({ timeout: 15_000 });
}

/** Turns the dial, which is a slider that also listens to the keyboard. */
export async function dial(page: Page, value: number) {
  await page.getByRole('slider').fill(String(value));
}

export const hole = (page: Page, n: number) => page.locator('.gap').nth(n);
export const loose = (page: Page, word: string) => page.locator('.afloat', { hasText: word });

/** Writes postcards until three of them hold. */
export async function weather(page: Page) {
  const keep = page.getByRole('button', { name: /^Keep/ });
  for (let i = 0; i < 12 && !(await keep.count()); i++) {
    await write(page, 'Write three postcards');
  }
  await expect(keep).toHaveCount(3);
}

const customs = (page: Page) => page.locator('.night4[data-busy="no"]').waitFor();
/** Night 4, step one, by tapping: two emails into each tray. */
export async function sortSix(page: Page) {
  await customs(page);
  for (const name of [/^Danger/, /^Junk/, /^Danger/, /^Junk/, /^Deliver/, /^Deliver/]) {
    await page.locator('.mail:not(.ghost)').click();
    await page.getByRole('button', { name }).click();
    await customs(page);
  }
  await press(page, 'Done');
  await page.locator('.sack').first().waitFor();
}

/** Night 4, step two, with one sack for each tray. */
export async function learnFromThree(page: Page) {
  for (const name of [/^Scams about/, /^Adverts/, /^Orders/])
    await page.getByRole('button', { name }).click();
  await press(page, 'Let it eat');
  await page.getByRole('button', { name: 'Next' }).waitFor({ timeout: 12_000 });
}

/** Finds the twin of both exam emails by tapping. `look` is called while they lie side by side. */
export async function findTwins(page: Page, look = async () => {}) {
  for (const { exam, choices } of night4.pairs) {
    await customs(page);
    await page.locator('.mail:not(.ghost)').click();
    const twin = choices.findIndex((c) => c.split('.')[0] === exam.split('.')[0]);
    await page.locator('.choice').nth(twin).click();
    await page.locator('.pair').waitFor();
    await look();
    await press(page, 'Close');
    await page.locator('.pair').waitFor({ state: 'detached' });
  }
}

/** Ties the twins together and takes the second exam. */
export async function tieTwins(page: Page) {
  await customs(page);
  await page.locator('.string:not(.ghost)').click();
  await page.locator('.pile-of-mail').click();
  await press(page, 'Start the exam');
  await page.getByRole('button', { name: 'Next' }).waitFor();
}

/** Marks letters of a word at the desk and lets go. */
export async function tearOff(page: Page, word: string, piece: string, touch: boolean) {
  const sheet = page
    .locator('.forms .sheet')
    .filter({ has: page.getByText(word, { exact: true }) });
  // While the paper unfolds, its letters are not where they will be
  await sheet.evaluate((s) => Promise.all(s.getAnimations().map((a) => a.finished)));
  const letters = sheet.locator('.ch');
  const start = word.lastIndexOf(piece);
  const ends = [letters.nth(start), letters.nth(start + piece.length - 1)] as const;
  await (await drag(page, await middle(ends[0]), await middle(ends[1]), touch))();
}

/** Plays "Mail from Turkey" from its drawer until the old letter opens. */
export async function playTurkey(page: Page, touch: boolean) {
  await page.getByRole('button', { name: /^Mail from Turkey/ }).click();
  await press(page, 'Give it 24 letters');
  await press(page, 'See the endings');
  await tearOff(page, 'hastanede', 'de', touch);
  await tearOff(page, 'hastaneden', 'den', touch);
  await press(page, 'See the slips');
  await press(page, 'the');
}

/** Opens the three drawers, one after another. */
export async function playDesk(page: Page, touch: boolean) {
  await playTurkey(page, touch);
  await press(page, 'Close');
  await press(page, 'Back to the desk');
  await press(page, 'How strict should it be?');
  await page.getByRole('slider').press('End');
  await press(page, 'Keep it like this');
  await press(page, 'Back to the desk');
  await press(page, 'Your own message');
  await page.getByRole('textbox').fill('Click here to verify your account today');
  await press(page, 'Let it sort');
  await expect(page.locator('.own .its')).toBeVisible();
  await press(page, 'Back to the desk');
}
