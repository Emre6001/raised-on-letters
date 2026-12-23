import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import {
  atHarbour,
  byHand,
  chooseQuarrel,
  dial,
  letter,
  open,
  press,
  scrap,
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
