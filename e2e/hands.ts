import { expect, type Page } from '@playwright/test';
import type { SavedCreature } from '../src/creature/creature';
import { tearByDragging, watchErrors } from './helpers';

export const GOOD = ['boat', 'house', 'keep', 'the', 'light', 'ing'];
export const TRAP = ['lighthouse', 'sleeping', 'burning', 'waiting', 'keeper', 'night'];

const QUARREL: SavedCreature = {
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
    const save = { version: 1, seed: 5, creature, night: 1, letter: 0, pieces: [] };
    const rest = { eaten: [creature.about], bestLine: '', calm: null };
    const sound = { voices: true, effects: true, music: true };
    localStorage['raised-on-letters'] = JSON.stringify({ ...save, ...rest, sound });
  }, QUARREL);

/** Plays with real input, but without the pauses that are there for reading. */
export async function open(page: Page) {
  const errors = watchErrors(page);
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
  page.getByRole('button', { name: new RegExp(`^Spit out ${piece}\\b`) });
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
    if (piece !== 'lighthouse' || (await eat(page).isVisible()))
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
export async function chooseQuarrel(page: Page) {
  await page.getByRole('button', { name: /^Quarrel/ }).press('Enter');
  await page.getByRole('button', { name: 'Keep it' }).press('Enter');
  await page.getByRole('button', { name: 'Start Night 1' }).press('Enter');
}

/** Out of the bag, its first words come from the note about it. */
export async function climbsOut(page: Page) {
  const note = /^((quarrel|has|two|heads|and|opinions|likes|storms|cake) ?)+$/i;
  await expect(page.locator('.corner .says', { hasText: note })).toBeVisible();
}

export async function upToLighthouse(page: Page, hands: Hands) {
  await next(page, hands, 'The king is singing');
  await hands.tear('ing');
  await hands.eat();
  await next(page, hands, 'The boatkeeper');
  await hands.drop('ing');
  for (const piece of GOOD.slice(0, 3)) await hands.tear(piece);
  await hands.eat();
  await climbsOut(page);
  await next(page, hands, 'The lighthouse keeper');
}

export async function toTheEnd(page: Page, hands: Hands) {
  await upToLighthouse(page, hands);
  for (const piece of GOOD.slice(3)) await hands.tear(piece);
  await expect(page.getByText('tokens')).toHaveCount(0);
  await hands.eat();
  await next(page, hands, 'housekeeper');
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
