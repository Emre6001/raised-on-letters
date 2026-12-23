import { expect, type Page, test } from '@playwright/test';
import { sidewaysScroll, tearByDragging, watchErrors } from './helpers';

const GOOD = ['boat', 'house', 'keep', 'the', 'light', 'ing'];
const TRAP = ['lighthouse', 'sleeping', 'burning', 'waiting', 'keeper', 'night'];

/** Plays with real input, but without the pauses that are there for reading. */
async function open(page: Page) {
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
  await page.goto('/');
  await expect(message(page)).toContainText('Help it');
  return errors;
}
const message = (page: Page) => page.locator('.message');
const heard = (page: Page) =>
  expect.poll(() =>
    page.evaluate(() => (window as unknown as { heard: string[] }).heard.join(' ')),
  );
const eat = (page: Page) => page.getByRole('button', { name: 'Let it eat' });
const hint = (page: Page) => page.getByRole('button', { name: 'Hint' });
const pocket = (page: Page, piece: string) =>
  page.getByRole('button', { name: new RegExp(`^Spit out ${piece}\\b`) });
const letter = (page: Page, text: string) => page.getByRole('paragraph').filter({ hasText: text });

type Hands = {
  open(): Promise<void>;
  tear(piece: string): Promise<void>;
  drop(piece: string): Promise<void>;
  eat(): Promise<void>;
};
const byHand = (page: Page, touch: boolean): Hands => ({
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
const byKeys = (page: Page): Hands => {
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

async function scrap(page: Page, touch: boolean) {
  await tearByDragging(page, 'house', touch);
  await expect(page.locator('.envelope')).toBeVisible();
}

/** Opens the next envelope and waits until the letter can be used. */
async function next(page: Page, hands: Hands, text: string) {
  await expect(page.locator('.envelope')).toBeVisible();
  await hands.open();
  await expect(letter(page, text)).toBeAttached();
  await expect(eat(page)).toBeEnabled();
}

/** The bag opens after the second letter. */
async function chooseQuarrel(page: Page) {
  await page.getByRole('button', { name: /^Quarrel/ }).press('Enter');
  await page.getByRole('button', { name: 'Keep it' }).press('Enter');
  await page.getByRole('button', { name: 'Bring it out' }).press('Enter');
  const note = /^((quarrel|has|two|heads|and|opinions|likes|storms|cake) ?)+$/i;
  await expect(page.getByText(note).first()).toBeVisible();
}

async function upToLighthouse(page: Page, hands: Hands) {
  await next(page, hands, 'The king is singing');
  await hands.tear('ing');
  await hands.eat();
  await next(page, hands, 'The boatkeeper');
  await hands.drop('ing');
  for (const piece of GOOD.slice(0, 3)) await hands.tear(piece);
  await hands.eat();
  await chooseQuarrel(page);
  await next(page, hands, 'The lighthouse keeper');
}

async function toTheEnd(page: Page, hands: Hands) {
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

test('good pieces finish the night by hand', async ({ page, hasTouch }) => {
  test.setTimeout(45_000);
  const errors = await open(page);
  await scrap(page, hasTouch);
  await toTheEnd(page, byHand(page, hasTouch));

  const ending = page.locator('.ending');
  await expect(ending).toContainText('tokens');
  const [last, now] = ((await ending.textContent()) ?? '').match(/\d+\.\d/g)?.map(Number) ?? [];
  expect(last).toBeGreaterThan(0);
  expect(((await ending.textContent()) ?? '').includes('hardly fit')).toBe(
    (now as number) > (last as number),
  );
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(letter(page, 'lighthouse')).toBeAttached();
  expect(errors).toEqual([]);
});

test('only the keyboard finishes the night', async ({ page }) => {
  test.setTimeout(45_000);
  const errors = await open(page);
  const hands = byKeys(page);
  await page.locator('.words').focus();
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Enter');
  await toTheEnd(page, hands);
  await expect(page.locator('.ending')).toContainText('tokens');
  expect(errors).toEqual([]);
});

test('long words pass practice but fail the wax letter, then can be put right', async ({
  page,
  hasTouch,
}) => {
  test.setTimeout(45_000);
  await open(page);
  await scrap(page, hasTouch);
  const hands = byHand(page, hasTouch);
  await upToLighthouse(page, hands);
  for (const piece of GOOD.slice(0, 3)) await hands.drop(piece);
  for (const piece of TRAP) await hands.tear(piece);
  await hands.eat();
  await next(page, hands, 'housekeeper');
  await hands.eat();

  await expect(message(page)).toContainText('coughed up the last letter');
  await expect(letter(page, 'The lighthouse keeper')).toBeAttached();
  await hands.eat();
  await expect(message(page)).toContainText('asleep');
  await hands.drop('lighthouse');
  await heard(page).toContain('awake again');
  for (const piece of TRAP.slice(1)) await hands.drop(piece);
  for (const piece of ['light', 'house', 'keep', 'the', 'ing', 'boat']) await hands.tear(piece);
  await hands.eat();
  await expect(message(page)).toContainText('The same letter again');
  await expect(page.locator('.envelope')).toHaveCount(0);
  await expect(eat(page)).toBeEnabled();
  await hands.eat();
  await heard(page).toContain('tokens');
});

test('hints alone lead to a pass', async ({ page, hasTouch }) => {
  test.setTimeout(45_000);
  await open(page);
  await scrap(page, hasTouch);
  const hands = byHand(page, hasTouch);
  for (const text of ['The king is singing', 'The boatkeeper', 'The lighthouse keeper']) {
    await next(page, hands, text);
    for (let i = 0; i < 12; i++) {
      for (let press = 0; press < 3; press++) await hint(page).click();
      const said = (await message(page).textContent()) ?? '';
      if (said.includes('look good')) break;
      const [, drop] = /Spit out "(.+?)"/.exec(said) ?? [];
      const [, tear] = /tear(?:ing)? "(.+?)"/.exec(said) ?? [];
      expect(tear, said).toBeTruthy();
      if (drop) await hands.drop(drop);
      await hands.tear(tear as string);
    }
    await hands.eat();
    if (text === 'The boatkeeper') await chooseQuarrel(page);
  }
  await next(page, hands, 'housekeeper');
  await hands.eat();
  await heard(page).toContain('tokens');
});

test('pressing twice, or tearing while it eats, changes nothing', async ({ page, hasTouch }) => {
  const errors = await open(page);
  await scrap(page, hasTouch);
  const hands = byHand(page, hasTouch);
  await next(page, hands, 'The king is singing');
  await hands.tear('ing');
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Let it eat'),
    );
    button?.click();
    button?.click();
  });
  await tearByDragging(page, 'king', hasTouch).catch(() => {});
  await next(page, hands, 'The boatkeeper');
  await expect(pocket(page, 'ing')).toHaveCount(1);
  await expect(page.getByRole('button', { name: /^Spit out/ })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('the longest letter with full pockets fits a small screen', async ({ page, hasTouch }) => {
  test.setTimeout(45_000);
  await page.setViewportSize(hasTouch ? { width: 375, height: 667 } : { width: 1000, height: 510 });
  await open(page);
  await scrap(page, hasTouch);
  const hands = byHand(page, hasTouch);
  await upToLighthouse(page, hands);
  await expect(page.locator('.bag')).toBeHidden();
  for (const piece of GOOD.slice(3)) await hands.tear(piece);
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  await expect(eat(page)).toBeInViewport({ ratio: 1 });
  await expect(message(page)).toBeInViewport({ ratio: 1 });
  // Nothing may push the desk out of place, not even the bag that slid away
  const pushed = await page.evaluate(() => {
    const game = document.querySelector('.game') as HTMLElement;
    game.scrollTop = 200;
    return game.scrollTop;
  });
  expect(pushed).toBe(0);
});

test('nothing about the next letter shows while its envelope is closed', async ({
  page,
  hasTouch,
}) => {
  await open(page);
  await scrap(page, hasTouch);
  await expect(page.locator('.bar')).toBeHidden();
  await expect(eat(page)).toHaveCount(0);
});

test('a quick player can tear the very first scrap at once', async ({ page, hasTouch }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('.ch').first().waitFor();
  await tearByDragging(page, 'house', hasTouch);
  await expect(page.locator('.envelope')).toBeVisible({ timeout: 4000 });
});
