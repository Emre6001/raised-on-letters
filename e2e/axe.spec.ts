import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import {
  AFTER_NIGHT_2,
  atCustoms,
  atDesk,
  atHarbour,
  atMarket,
  byHand,
  change,
  chooseQuarrel,
  dial,
  findTwins,
  learnFromThree,
  letter,
  open,
  press,
  scrap,
  sortSix,
  tearOff,
  tieTwins,
  toTheEnd,
  weather,
  write,
} from './hands';

/** Nothing that keeps people out: only axe's two highest levels count. */
async function clean(page: Page, screen: string) {
  // Colours are only right once everything has faded in
  await page.waitForTimeout(600);
  const { violations } = await new AxeBuilder({ page }).analyze();
  // The envelope is drawn three times, so its label can never repeat every word in the drawing.
  // It does say to whom it goes and why it came back.
  const known = 'label-content-name-mismatch .envelope';
  const bad = violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
    .filter((v) => v.replace(':', '') !== known);
  expect.soft(bad, screen).toEqual([]);
}

test('the opening and the maker', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await clean(page, 'title');
  await press(page, 'Settings');
  await clean(page, 'settings');
  await press(page, 'Close');
  await press(page, 'Start');
  await expect(page.locator('.caption')).toContainText('never arrive');
  await clean(page, 'story');
  await press(page, 'Skip');
  await expect(page.locator('.pad')).toBeVisible();
  await clean(page, 'maker');
  await page.getByRole('button', { name: /^Quarrel/ }).click();
  await clean(page, 'a ready-made creature');
  await page.reload();
  await press(page, 'Start');
  await press(page, 'Skip');
  await chooseQuarrel(page);
  await expect(letter(page, 'lighthouse')).toBeAttached();
  await clean(page, 'scrap in the dark');
});

test('Night 1', async ({ page, hasTouch }) => {
  test.setTimeout(90_000);
  await open(page);
  await scrap(page, !!hasTouch);
  await clean(page, 'envelope');
  await byHand(page, !!hasTouch).open();
  await expect(letter(page, 'The king is singing')).toBeAttached();
  await clean(page, 'letter');
  // The same letter comes again after a reload
  await page.reload();
  await press(page, 'Continue');
  await toTheEnd(page, byHand(page, !!hasTouch));
  await expect(page.locator('.ending')).toBeVisible();
  await clean(page, 'ending');
  await press(page, 'Close the counter');
  await expect(page.getByRole('button', { name: 'Go to the harbour' })).toBeVisible();
  await clean(page, 'between nights');
  await press(page, 'Clerk’s notebook');
  await clean(page, 'notebook');
});

for (const [step, name] of ['ropes', 'old letter', 'new letter'].entries())
  test(`Night 2, ${name}`, async ({ page }) => {
    await atHarbour(page, step);
    await clean(page, name);
    if (!step) return;
    await write(page);
    await clean(page, `${name}, written`);
  });

test('Night 2, storm to stamp', async ({ page }) => {
  test.setTimeout(60_000);
  await atHarbour(page, 3);
  await dial(page, 2);
  await write(page, 'Write three postcards');
  await clean(page, 'snapped ropes');
  await dial(page, 0.6);
  await weather(page);
  await clean(page, 'postcards');
  await page.getByRole('button', { name: /^Keep/ }).first().click();
  await expect(page.locator('.ending')).toBeVisible();
  await clean(page, 'ending');
  await press(page, 'Leave the harbour');
  await expect(page.locator('.stamp-page')).toBeVisible();
  await clean(page, 'stamp');
  await press(page, 'Close');
  await clean(page, 'last page');
});

test('Night 3, the unknown word', async ({ page }) => {
  test.setTimeout(60_000);
  await atHarbour(page);
  await change(page, AFTER_NIGHT_2);
  await page.reload();
  await press(page, 'Go to the market');
  await clean(page, 'the old letter');
  await press(page, 'Close');
  await expect(page.locator('.market-letter')).toBeVisible();
  await clean(page, 'shelves');
  await page.locator('.plank').first().click();
  await press(page, 'Next');
  await expect(page.locator('.clue')).toHaveCount(6);
  for (const n of [1, 3]) await page.locator('.clue').nth(n).click();
  await clean(page, 'two letters chosen');
  await press(page, 'Let it eat');
  await expect(page.getByRole('button', { name: 'Look at the old letter' })).toBeVisible();
  await clean(page, 'it is sure');
  await press(page, 'Look at the old letter');
  await page.waitForTimeout(1700);
  await clean(page, 'the word is found');
});

test('Night 3, the unfair shelf', async ({ page }) => {
  test.setTimeout(60_000);
  await atMarket(page, 2);
  await clean(page, 'the parcel');
  await page.locator('.scale').last().click();
  await clean(page, 'what taught it');
  await press(page, 'Close');
  await press(page, 'Next');
  for (const n of [1, 2, 4]) {
    await page.locator('.night3[data-busy="no"]').waitFor();
    await clean(page, `the pile before letter ${n}`);
    await page.locator('.clue').nth(n).click();
  }
  await press(page, 'Next');
  await clean(page, 'last page of Night 3');
});

test('Night 4, the mail and the sacks', async ({ page }) => {
  test.setTimeout(90_000);
  await atCustoms(page);
  await clean(page, 'an email and three trays');
  await sortSix(page);
  await clean(page, 'the sacks');
  await learnFromThree(page);
  await clean(page, 'its answers');
  await page.locator('.stamped').first().click();
  await clean(page, 'the words that decided');
});

test('Night 4, the exam', async ({ page }) => {
  test.setTimeout(90_000);
  await atCustoms(page, 2);
  await press(page, 'Start the exam');
  await page.getByRole('button', { name: 'Look closer' }).waitFor();
  await clean(page, 'the first score');
  await press(page, 'Look closer');
  await page.locator('.night4[data-busy="no"]').waitFor();
  await clean(page, 'one email and four others');
  await findTwins(page, () => clean(page, 'the twins'));
  await clean(page, 'the string');
  await tieTwins(page);
  await clean(page, 'the second score');
  await press(page, 'Next');
  await clean(page, 'last page');
});

test('the customs desk and its mail from Turkey', async ({ page, hasTouch }) => {
  test.setTimeout(90_000);
  await atDesk(page, ['strict']);
  await clean(page, 'three drawers');
  await press(page, 'Mail from Turkey');
  await page.getByRole('button', { name: 'Give it 24 letters' }).waitFor();
  await clean(page, 'three Turkish letters');
  await press(page, 'Give it 24 letters');
  await press(page, 'See the endings');
  await tearOff(page, 'hastanede', 'de', !!hasTouch);
  await clean(page, 'two words with endings');
  await tearOff(page, 'hastaneden', 'den', !!hasTouch);
  await page.getByRole('button', { name: 'See the slips' }).waitFor();
  await clean(page, 'all endings are off');
  await press(page, 'See the slips');
  await press(page, 'in');
  await clean(page, 'two slips');
  await press(page, 'the');
  await page.getByRole('dialog').waitFor();
  await clean(page, 'the old letter with five words');
});

test('the dial and your own message', async ({ page }) => {
  test.setTimeout(60_000);
  await atDesk(page);
  await press(page, 'How strict should it be?');
  await page.getByRole('slider').press('PageUp');
  await clean(page, 'envelopes and flames');
  await press(page, 'Keep it like this');
  await clean(page, 'both mistakes');
  await press(page, 'Back to the desk');
  await press(page, 'Your own message');
  await clean(page, 'an empty message');
  await page.getByRole('textbox').fill('Click here to verify your account. '.repeat(60));
  await press(page, 'Let it sort');
  await page.locator('.own .its').waitFor();
  await clean(page, 'a long message, sorted');
});
