import { expect, type Page, test } from '@playwright/test';
import type { Save } from '../src/app/save';
import { byHand, chooseQuarrel, GOOD, letter, next, open, scrap, toTheEnd } from './hands';
import { tearByDragging } from './helpers';

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const title = (page: Page) => page.getByRole('heading', { name: 'Raised on Letters' });
const saved = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('raised-on-letters') ?? 'null') as Save);
const comeBack = async (page: Page) => {
  await page.reload();
  await expect(title(page)).toBeVisible();
  await press(page, 'Continue');
};

test('it opens in the dark, the title comes with the first piece, and a press skips it', async ({
  page,
  hasTouch,
}) => {
  // At normal speed, or the title is gone before anyone can look
  await page.goto('/');
  await page.locator('.words').waitFor();
  await expect(page.locator('.dark')).toBeVisible();
  await expect(title(page)).toHaveCount(0);
  await expect(page.getByRole('button')).toHaveCount(2); // the creature and Settings: no menu
  await tearByDragging(page, 'house', hasTouch);
  await expect(title(page)).toBeVisible();
  await page.waitForTimeout(1100);
  await page.keyboard.press('Space');
  await expect(page.locator('.envelope')).toBeVisible({ timeout: 1500 });
  await expect(page.locator('.dark')).toHaveCount(0);
  await expect(title(page)).toHaveCount(0);
});

test('coming back after each letter finds the same letter, creature and pieces', async ({
  page,
  hasTouch,
}) => {
  test.setTimeout(60_000);
  const errors = await open(page);
  const hands = byHand(page, hasTouch);
  await scrap(page, hasTouch);
  await comeBack(page);
  await next(page, hands, 'The king is singing');
  await hands.tear('ing');
  await hands.eat();
  await expect(page.locator('.envelope')).toBeVisible();

  await comeBack(page);
  await next(page, hands, 'The boatkeeper');
  expect((await saved(page)).pieces).toEqual(['ing']);
  await hands.drop('ing');
  for (const piece of GOOD.slice(0, 3)) await hands.tear(piece);
  await hands.eat();
  await chooseQuarrel(page);
  await expect(page.locator('.envelope')).toBeVisible();

  const before = await saved(page);
  expect(before.creature).toMatchObject({ name: 'Quarrel', readymade: 'quarrel' });
  await page.reload();
  await expect(page.getByText('Quarrel is waiting for you.')).toBeVisible();
  await press(page, 'Continue');
  await next(page, hands, 'The lighthouse keeper');
  expect(await saved(page)).toEqual(before);
  for (const piece of GOOD.slice(3)) await hands.tear(piece);
  await hands.eat();
  await expect(page.locator('.envelope')).toBeVisible();

  await comeBack(page);
  await next(page, hands, 'housekeeper');
  await expect(page.locator('.pocket.full')).toHaveCount(6);
  await hands.eat();
  await expect(page.locator('.envelope')).toBeVisible();
  await comeBack(page);
  await hands.open();
  await expect(page.locator('.mark')).toHaveText('Unknown language');
  expect(errors).toEqual([]);
});

test('starting again asks once before the creature is erased', async ({ page, hasTouch }) => {
  test.setTimeout(45_000);
  await open(page);
  await scrap(page, hasTouch);
  await toTheEnd(page, byHand(page, hasTouch));
  await press(page, 'Close the counter');
  await expect(page.getByText('Night 1 is over.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Night 1 is over.')).toBeVisible();

  await press(page, 'Start again');
  await expect(page.getByText('This erases Quarrel for good.')).toBeVisible();
  expect((await saved(page)).creature).not.toBeNull();
  await press(page, 'Keep it');

  // Between nights its quirk can be changed, and stays changed
  await press(page, 'Settings');
  await expect(page.getByRole('radio', { name: 'Risk-taker' })).toBeChecked();
  await page.locator('.settings .card', { hasText: 'Repeater' }).click();
  await press(page, 'Close');
  await page.reload();
  await press(page, 'Settings');
  await expect(page.getByRole('radio', { name: 'Repeater' })).toBeChecked();
  await press(page, 'Close');

  await press(page, 'Start again');
  await press(page, 'Erase it');
  await expect(letter(page, 'lighthouse')).toBeAttached();
  await expect(page.locator('.dark')).toBeVisible();
  expect(await saved(page)).toMatchObject({ creature: null, letter: 0, night: 1, pieces: [] });
});

test('Night 1 can be played again with the same creature', async ({ page, hasTouch }) => {
  test.setTimeout(60_000);
  await open(page);
  const hands = byHand(page, hasTouch);
  await scrap(page, hasTouch);
  await toTheEnd(page, hands);
  await press(page, 'Close the counter');
  await press(page, 'Play Night 1 again');
  await scrap(page, hasTouch);
  await next(page, hands, 'The king is singing');
  await hands.tear('ing');
  await hands.eat();
  await next(page, hands, 'The boatkeeper');
  await hands.drop('ing');
  for (const piece of GOOD.slice(0, 3)) await hands.tear(piece);
  await hands.eat();
  // No maker this time: it only climbs out
  await next(page, hands, 'The lighthouse keeper');
  expect((await saved(page)).creature?.name).toBe('Quarrel');
});

test('no hidden button leads a screen reader nowhere', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  await expect(page.locator('body > button, body > div:not(.tag)')).toHaveCount(0);
});

test('settings are kept, and erasing everything asks first', async ({ page, hasTouch }) => {
  await open(page);
  await scrap(page, hasTouch);
  await press(page, 'Settings');
  await expect(page.getByRole('radio')).toHaveCount(0);
  await page.getByLabel('Sound').uncheck();
  await page.getByLabel('Less motion').uncheck();
  await expect(page.locator('html')).not.toHaveClass(/calm/);
  await page.keyboard.press('Escape');
  await page.reload();
  await press(page, 'Settings');
  await expect(page.getByLabel('Sound')).not.toBeChecked();
  await expect(page.getByLabel('Less motion')).not.toBeChecked();
  await press(page, 'Erase everything');
  await press(page, 'Keep it');
  await press(page, 'Erase everything');
  await press(page, 'Erase it');
  await expect(page.locator('.dark')).toBeVisible();
  expect(await saved(page)).toMatchObject({ letter: 0, muted: true });
});

test('the game works where the browser keeps nothing', async ({ page, hasTouch }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('denied', 'SecurityError');
      },
    });
  });
  const errors = await open(page);
  await scrap(page, hasTouch);
  await press(page, 'Settings');
  await expect(page.getByText('does not keep your game')).toBeVisible();
  expect(errors).toEqual([]);
});
