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

test('the Tab key passes the pale word that shows the way', async ({ page }) => {
  await atMarket(page);
  await word(page).focus();
  await page.locator('.ghost').waitFor();
  await page.keyboard.press('Tab');
  await expect(shelf(page, 0)).toBeFocused();
});

test('switching on less motion stops the pale word that shows the way', async ({ page }) => {
  await atMarket(page);
  const pale = page.locator('.ghost');
  await pale.waitFor();
  await press(page, 'Settings');
  await page.getByLabel('Less motion').check();
  await press(page, 'Close');
  await expect(pale).toHaveCount(0);
  // It came back every 2.6 seconds
  await expect(pale.waitFor({ timeout: 3200 })).rejects.toThrow();
});

test('the whole search works with the keyboard', async ({ page }) => {
  test.setTimeout(45_000);
  await atMarket(page);
  await word(page).press('Enter');
  await shelf(page, 2).press('Enter');
  await ready(page);
  await expect(word(page)).toBeFocused();
  await word(page).press('Enter');
  await shelf(page, 0).press('Enter');
  await page.getByRole('button', { name: 'Next' }).press('Enter');
  await ready(page);
  await clue(page, 1).press('Enter');
  await clue(page, 2).press('Space');
  await eat(page).press('Enter');
  await ready(page);
  await expect(eat(page)).toBeFocused();
  // The oldest of the two is number 1
  await clue(page, 5).press('Enter');
  await clue(page, 3).press('Enter');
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

for (const step of [0, 1, 2])
  test(`closing the page at step ${step + 1} comes back to it`, async ({ page }) => {
    await atMarket(page, step);
    await page.reload();
    await press(page, step ? 'Continue' : 'Go to the market');
    if (!step) await press(page, 'Close');
    await ready(page);
    await expect(
      page.locator(['.market-letter', '.clue', '.parcel'][step] as string).first(),
    ).toBeVisible();
  });

const scaleNames = (page: Page) =>
  page
    .locator('.scale')
    .evaluateAll((all) => all.map((e) => e.querySelector(':scope > span')?.textContent));
const UNFAIR = [
  'nurse leans to she',
  'weaver leans to she',
  'captain leans to he',
  'doctor leans to he',
];
const FAIR = ['nurse is level', 'weaver is level', 'captain is level', 'doctor is level'];
/** To the pile of letters under the parcel that came back. */
async function toPile(page: Page) {
  await press(page, 'Next');
  await expect(page.locator('.clue')).toHaveCount(6);
  await ready(page);
}
async function give(page: Page, n: number) {
  await clue(page, n).click();
  await ready(page);
}

test('the parcel comes back because the doctor leans to he', async ({ page }) => {
  await atMarket(page, 2);
  await expect(page.locator('.parcel')).toHaveText(
    'Returned. We asked for him, but the doctor is a woman.',
  );
  expect(await scaleNames(page)).toEqual(UNFAIR);
  for (const scale of await page.locator('.scale').all())
    await expect(scale).toBeInViewport({ ratio: 1 });
  const doctor = page.getByRole('button', { name: 'doctor leans to he' });
  await doctor.focus();
  await doctor.press('Enter');
  const taught = page.getByRole('dialog', { name: 'Where it read “doctor” with he or she' });
  await expect(taught.locator('.taught')).toHaveCount(1);
  await expect(taught.locator('mark')).toHaveText(['he', 'his', 'he']);
  await expect(taught.locator('mark').first()).toHaveCSS('text-decoration-line', 'underline');
  await page.keyboard.press('Escape');
  await expect(doctor).toBeFocused();
});

test('more of the same mail does not help, other letters do', async ({ page }) => {
  const errors = await atMarket(page, 2);
  await toPile(page);
  await expect(message(page)).toHaveText('Feed it letters until all four scales are level.');
  await give(page, 3);
  await expect(message(page)).toHaveText('That letter changed almost nothing.');
  expect((await scaleNames(page)).join()).not.toContain('level');
  // Taking it back
  await expect(clue(page, 3)).toHaveAttribute('aria-pressed', 'true');
  await give(page, 3);
  await expect(clue(page, 3)).toHaveAttribute('aria-pressed', 'false');
  expect(await scaleNames(page)).toEqual(UNFAIR);
  // Two presses at once give it once
  await clue(page, 1).evaluate((b: HTMLButtonElement) => {
    b.click();
    b.click();
  });
  await ready(page);
  await expect(clue(page, 1)).toHaveAttribute('aria-pressed', 'true');
  await give(page, 2);
  await clue(page, 4).click();
  await expect(message(page)).toHaveText('Now it asks who the doctor is, and the parcel arrives.');
  expect(await scaleNames(page)).toEqual(FAIR);
  await expect(page.locator('.parcel')).toContainText('Arrived.');
  expect(errors).toEqual([]);
});

test('the letters that taught it include the new ones', async ({ page }) => {
  await atMarket(page, 2);
  await toPile(page);
  await clue(page, 2).press('Enter');
  await ready(page);
  await expect(clue(page, 2)).toBeFocused();
  await page.getByRole('button', { name: /^captain/ }).click();
  await expect(page.locator('dialog .taught')).toHaveCount(2);
});

for (const [step, name] of ['Hint', 'Let it eat', 'Next'].entries())
  test(`step ${step + 1} fits a small screen`, async ({ page, hasTouch }) => {
    await page.setViewportSize(
      hasTouch ? { width: 375, height: 667 } : { width: 1000, height: 560 },
    );
    await atMarket(page, step);
    const fits = async (button: string) => {
      expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
      await expect(page.getByRole('button', { name: button })).toBeInViewport({ ratio: 1 });
    };
    await fits(name);
    if (step < 2) return;
    await toPile(page);
    await fits('Hint');
  });

test('the last page shows what is found and what is still open', async ({ page }) => {
  await atMarket(page, 2);
  await toPile(page);
  for (const n of [1, 2]) await give(page, n);
  await clue(page, 4).click();
  await press(page, 'Next');
  const ending = page.locator('.ending');
  await expect(ending).toContainText('It learned ombe from the words around it.');
  await expect(ending).toContainText('It was unfair because its letters were.');
  await expect(ending).toContainText('Five words of the old letter end in -en');
  await expect(ending.locator('.found')).toHaveText('sea');
  await expect(ending.getByRole('button', { name: 'Clerk’s notebook' })).toBeVisible();
  const { night, reached, letter, found } = await saved(page);
  expect({ night, reached, letter, found }).toEqual({
    night: 4,
    reached: 4,
    letter: 0,
    found: ['ombeen'],
  });
  await press(page, 'Leave the market');
  await expect(page.getByText('Night 3 is over.')).toBeVisible();
});

test('the hints alone level the scales', async ({ page }) => {
  await atMarket(page, 2);
  await toPile(page);
  await press(page, 'Hint');
  await expect(message(page)).toHaveText('Look at the scale that leans most.');
  await press(page, 'Hint');
  await expect(message(page)).toHaveText('It needs a letter about the nurse.');
  for (let i = 0; i < 3; i++) {
    for (let n = 0; n < 3; n++) await press(page, 'Hint');
    await page.locator('.clue.wiggle').click();
    if (i < 2) await ready(page);
  }
  await expect(message(page)).toContainText('the parcel arrives');
});
