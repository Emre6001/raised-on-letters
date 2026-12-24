import { expect, type Page, test } from '@playwright/test';
import {
  AFTER_NIGHT_2,
  atHarbour,
  atMarket,
  change,
  dragBetween,
  message,
  press,
  saved,
  spot,
} from './hands';
import { sidewaysScroll } from './helpers';

const FOOD = ['herring', 'bread', 'cheese', 'soup'];
const word = (page: Page) => page.getByRole('button', { name: 'ombe', exact: true });
const shelf = (page: Page, n: number) => page.locator('.plank').nth(n);
const clue = (page: Page, n: number) => page.locator('.clue').nth(n);
const ready = (page: Page) => expect(page.locator('.night3')).toHaveAttribute('data-busy', 'no');
const eat = (page: Page) => page.getByRole('button', { name: 'Let it eat' });
const oldLetter = (page: Page) => page.getByRole('dialog', { name: 'The old letter' });

test('the old letter opens first, with the word that is in the mail', async ({ page }) => {
  await atHarbour(page);
  await change(page, AFTER_NIGHT_2);
  await page.reload();
  await press(page, 'Go to the market');
  await expect(oldLetter(page)).toContainText('This word is in tonight’s mail too.');
  await expect(oldLetter(page).locator('.wanted')).toHaveText('ombe');
  await press(page, 'Close');
  await expect(page.locator('.market-letter')).toContainText('The boats came back from the');
  await expect(message(page)).toHaveText('Put “ombe” on the shelf where it belongs.');
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
});

test('when the word is known the letter stays closed', async ({ page }) => {
  await atMarket(page, 0, ['ombeen']);
  await expect(oldLetter(page)).toHaveCount(0);
});

test('a wrong shelf sounds wrong and costs nothing, the right one goes on', async ({
  page,
  hasTouch,
}) => {
  const errors = await atMarket(page);
  await dragBetween(page, word(page), shelf(page, 1), hasTouch);
  // It reads the sentence with a word from that shelf
  await expect(page.locator('.tried')).toHaveText(new RegExp(`^(${FOOD.join('|')})$`));
  await expect(message(page)).toHaveText('That sounds wrong, so try another shelf.');
  await ready(page);
  await expect(page.locator('.tried')).toHaveCount(0);
  await expect(word(page)).toBeInViewport();
  expect((await saved(page)).letter).toBe(0);
  await dragBetween(page, word(page), shelf(page, 0), hasTouch);
  await expect(message(page)).toContainText('That sounds right');
  await press(page, 'Next');
  await expect(page.locator('.clue')).toHaveCount(6);
  expect((await saved(page)).letter).toBe(1);
  expect(errors).toEqual([]);
});

test('letting go beside the shelves brings the word back', async ({ page, hasTouch }) => {
  await atMarket(page);
  await dragBetween(page, word(page), page.locator('.message'), hasTouch);
  const away = async () => {
    const [at, slot] = [await spot(word(page)), await spot(page.locator('.slot'))];
    return Math.hypot(at.x - slot.x, at.y - slot.y);
  };
  await expect.poll(away).toBeLessThan(5);
  await expect(message(page)).toHaveText('Put “ombe” on the shelf where it belongs.');
});

test('the shelf works with taps', async ({ page }) => {
  await atMarket(page);
  await word(page).click();
  await expect(word(page)).toHaveAttribute('aria-pressed', 'true');
  await shelf(page, 0).click();
  await expect(message(page)).toContainText('That sounds right');
});

test('the whole search works with the keyboard', async ({ page }) => {
  await atMarket(page);
  await word(page).press('Enter');
  await shelf(page, 0).press('Enter');
  await page.getByRole('button', { name: 'Next' }).press('Enter');
  await ready(page);
  await clue(page, 1).press('Enter');
  await clue(page, 3).press('Space');
  await eat(page).press('Enter');
  await expect(message(page)).toContainText('the same company as “sea”');
  await expect(page.getByRole('button', { name: 'Look at the old letter' })).toBeFocused();
});

test('two letters that say little, then two that find the word', async ({ page }) => {
  const errors = await atMarket(page, 1);
  await expect(message(page)).toHaveText('Choose two letters, and it finds out by itself.');
  await expect(eat(page)).toBeDisabled();
  await clue(page, 0).click();
  await expect(eat(page)).toBeDisabled();
  await clue(page, 2).click();
  // Two presses at once feed it once
  await eat(page).evaluate((b: HTMLButtonElement) => {
    b.click();
    b.click();
  });
  await expect(message(page)).toHaveText('It is not sure yet, so swap a letter.');
  await ready(page);
  const scores = () =>
    page.locator('.score').evaluateAll((all) => all.map((e) => Number(e.textContent)));
  expect(Math.max(...(await scores()))).toBeLessThan(0.75);
  await expect(page.locator('.good.nearest')).toHaveCount(1);
  // The third choice takes the place of the oldest
  await clue(page, 3).click();
  await expect(clue(page, 0)).toHaveAttribute('aria-pressed', 'false');
  await clue(page, 5).click();
  await expect(clue(page, 2)).toHaveAttribute('aria-pressed', 'false');
  await eat(page).click();
  await expect(message(page)).toHaveText('It is sure: “ombe” keeps the same company as “sea”.');
  await expect(page.locator('.good.nearest')).toContainText('sea');
  expect(Math.max(...(await scores()))).toBeGreaterThanOrEqual(0.8);
  expect(errors).toEqual([]);
});

test('the found word goes into the old letter', async ({ page }) => {
  await atMarket(page, 1);
  await clue(page, 1).click();
  await clue(page, 3).click();
  await eat(page).click();
  await press(page, 'Look at the old letter');
  await expect(oldLetter(page)).toContainText('You found a word of the old letter.');
  await expect(oldLetter(page).locator('.found')).toHaveText('sea');
  await expect(oldLetter(page).locator('.open')).toHaveText('-en');
  expect((await saved(page)).found).toEqual(['ombeen']);
  await press(page, 'Close');
  await expect(page.getByRole('button', { name: 'Old letter: 1 of 12 words' })).toBeVisible();
});

test('the hints of the search give the answer in the end', async ({ page }) => {
  await atMarket(page);
  for (let i = 0; i < 3; i++) await press(page, 'Hint');
  await expect(message(page)).toHaveText('Try the shelf with “sea”.');
  await shelf(page, 0).click();
  await press(page, 'Next');
  await ready(page);
  await press(page, 'Hint');
  await expect(message(page)).toContainText('A letter helps when');
  await press(page, 'Hint');
  await expect(page.locator('.clue.wiggle')).toHaveCount(1);
  await press(page, 'Hint');
  await expect(page.locator('.clue.wiggle')).toHaveCount(2);
  for (const helps of await page.locator('.clue.wiggle').all()) await helps.click();
  await eat(page).click();
  await expect(message(page)).toContainText('It is sure');
});

for (const step of [0, 1])
  test(`closing the page at step ${step + 1} comes back to it`, async ({ page }) => {
    await atMarket(page, step);
    await page.reload();
    await press(page, step ? 'Continue' : 'Go to the market');
    if (!step) await press(page, 'Close');
    await ready(page);
    await expect(page.locator(step ? '.clue' : '.market-letter').first()).toBeVisible();
  });
