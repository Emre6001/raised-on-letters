import { expect, type Page, test } from '@playwright/test';
import intro from '../content/intro.json' with { type: 'json' };
import type { Save } from '../src/app/save';
import {
  AFTER_NIGHT_2,
  atHarbour,
  byHand,
  change,
  chooseQuarrel,
  climbsOut,
  dial,
  GOOD,
  letter,
  next,
  open,
  scrap,
  toTheEnd,
  weather,
} from './hands';
import { tearByDragging, watchErrors } from './helpers';

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const title = (page: Page) => page.getByRole('heading', { name: 'Raised on Letters' });
const saved = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('raised-on-letters') ?? 'null') as Save);
const comeBack = async (page: Page) => {
  await page.reload();
  await expect(title(page)).toBeVisible();
  await press(page, 'Continue');
};

test('title, story, creature, then the first scrap in the dark', async ({ page, hasTouch }) => {
  test.setTimeout(30_000);
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(title(page)).toBeVisible();
  await press(page, 'Start');
  const caption = page.locator('.caption');
  await expect(caption).toHaveText('Some letters never arrive. They all end up here.');
  await expect(caption).toContainText('Wrong address', { timeout: 6000 });
  await press(page, 'Skip');
  await expect(page.locator('.intro')).toHaveCount(0);
  await expect(page.locator('.pad')).toBeVisible();
  await chooseQuarrel(page);
  await expect(letter(page, 'lighthouse')).toBeAttached();
  await expect(page.locator('.dark')).toBeVisible();
  expect(await saved(page)).toMatchObject({ creature: { name: 'Quarrel' }, letter: 0 });
  await tearByDragging(page, 'house', hasTouch);
  await expect(page.locator('.envelope')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('.dark')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the story tells every line, in order, and ends by itself', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  const voices: number[] = [];
  page.on('response', (r) => {
    if (r.url().includes('/voice/')) voices.push(r.status());
  });
  await page.goto('/');
  await press(page, 'Start');
  for (const { text } of intro.lines)
    await expect(page.locator('.caption')).toHaveText(text, { timeout: 9000 });
  await expect(page.locator('.pad')).toBeVisible({ timeout: 9000 });
  expect(voices).toEqual(intro.lines.map(() => 200));
  expect(errors).toEqual([]);
});

test('the story can be left with Escape, and needs no recordings', async ({ page }) => {
  await page.route('**/voice/*', (route) => route.abort());
  await page.goto('/');
  await press(page, 'Start');
  await expect(page.locator('.caption')).toContainText('never arrive');
  await page.keyboard.press('Escape');
  await expect(page.locator('.pad')).toBeVisible();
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
  for (const piece of GOOD) await hands.tear(piece);
  await hands.eat();
  await climbsOut(page);
  await expect(page.locator('.envelope')).toBeVisible();

  const before = await saved(page);
  expect(before.creature).toMatchObject({ name: 'Quarrel', readymade: 'quarrel' });
  await page.reload();
  await expect(page.getByText('Quarrel is waiting for you.')).toBeVisible();
  await press(page, 'Continue');
  await next(page, hands, 'The beekeeper');
  expect(await saved(page)).toEqual(before);
  await expect(page.locator('.pocket.full')).toHaveCount(4);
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
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
  expect(await saved(page)).toMatchObject({ creature: null, letter: 0, night: 1, pieces: [] });
});

test('Night 1 can be played again with the same creature', async ({ page, hasTouch }) => {
  test.setTimeout(60_000);
  await open(page);
  const hands = byHand(page, hasTouch);
  await scrap(page, hasTouch);
  await toTheEnd(page, hands);
  await press(page, 'Close the counter');
  await press(page, 'Play a night again');
  await press(page, 'Night 1');
  await scrap(page, hasTouch);
  await next(page, hands, 'The king is singing');
  await hands.tear('ing');
  await hands.eat();
  await next(page, hands, 'The boatkeeper');
  for (const piece of GOOD) await hands.tear(piece);
  await hands.eat();
  await next(page, hands, 'The beekeeper');
  expect((await saved(page)).creature?.name).toBe('Quarrel');
});

test('playing an old night again leads back to the furthest night', async ({ page }) => {
  test.setTimeout(60_000);
  await atHarbour(page);
  await change(page, AFTER_NIGHT_2);
  await page.reload();
  await expect(page.getByText('Night 2 is over.')).toBeVisible();
  await press(page, 'Play a night again');
  await expect(page.getByRole('button', { name: 'Night 3' })).toHaveCount(0);
  await press(page, 'Back');
  await press(page, 'Play a night again');
  await press(page, 'Night 2');
  await expect(page.locator('.night2[data-busy="no"]')).toBeAttached();
  expect(await saved(page)).toMatchObject({ night: 2, reached: 3 });
  // It can also be left
  await page.reload();
  await press(page, 'Leave this night');
  await expect(page.getByText('Night 2 is over.')).toBeVisible();
  // Its last step
  await change(page, { night: 2, letter: 3 });
  await page.reload();
  await press(page, 'Continue');
  await dial(page, 0.6);
  await weather(page);
  await page.getByRole('button', { name: /^Keep/ }).first().click();
  await press(page, 'Leave the harbour');
  await press(page, 'Close');
  await expect(page.getByText('Night 2 is over.')).toBeVisible();
  expect(await saved(page)).toMatchObject({ night: 3, reached: 3 });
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
  await page.getByLabel('Music').uncheck();
  await page.getByLabel('Less motion').uncheck();
  await expect(page.locator('html')).not.toHaveClass(/calm/);
  await page.keyboard.press('Escape');
  await page.reload();
  await press(page, 'Settings');
  await expect(page.getByLabel('Music')).not.toBeChecked();
  await expect(page.getByLabel('Voices')).toBeChecked();
  await expect(page.getByLabel('Game sounds')).toBeChecked();
  await expect(page.getByLabel('Less motion')).not.toBeChecked();
  await press(page, 'Erase everything');
  await press(page, 'Keep it');
  await press(page, 'Erase everything');
  await press(page, 'Erase it');
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
  expect(await saved(page)).toMatchObject({ letter: 0, sound: { voices: true, music: false } });
});

test('the game works where the browser keeps nothing', async ({ page, hasTouch }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('denied', 'SecurityError');
      },
    });
  });
  const errors = watchErrors(page);
  await page.goto('/');
  await press(page, 'Start');
  await press(page, 'Skip');
  await chooseQuarrel(page);
  await letter(page, 'lighthouse').waitFor();
  await scrap(page, hasTouch);
  await press(page, 'Settings');
  await expect(page.getByText('does not keep your game')).toBeVisible();
  expect(errors).toEqual([]);
});
