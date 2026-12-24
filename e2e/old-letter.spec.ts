import { expect, type Page, test } from '@playwright/test';
import {
  AFTER_NIGHT_2,
  atHarbour,
  byHand,
  change,
  open,
  press,
  saved,
  scrap,
  toTheEnd,
} from './hands';
import { sidewaysScroll } from './helpers';

const goal = (page: Page, count = 0) =>
  page.getByRole('button', { name: `Old letter: ${count} of 12 words`, exact: true });
const opened = (page: Page) => page.getByRole('dialog', { name: 'The old letter' });

test('the old letter arrives at the end of Night 1 and stays in view', async ({
  page,
  hasTouch,
}) => {
  test.setTimeout(60_000);
  await open(page);
  const hands = byHand(page, hasTouch);
  await scrap(page, hasTouch);
  await expect(goal(page)).toHaveCount(0);
  await toTheEnd(page, hands);
  await expect(page.locator('.ending')).toContainText('ombeen');
  await expect(goal(page)).toBeVisible();
  await press(page, 'Close the counter');
  await expect(goal(page)).toBeVisible();
  // Starting again takes it away, because nobody has found it yet
  await press(page, 'Start again');
  await press(page, 'Erase it');
  await expect(goal(page)).toHaveCount(0);
});

test('it opens with one press, closes with Escape, and the focus comes back', async ({ page }) => {
  await atHarbour(page);
  await goal(page).focus();
  await page.keyboard.press('Enter');
  await expect(opened(page)).toContainText('Broder. Nikten old, ombeen hosk.');
  await expect(opened(page)).toContainText('Nobody has found out');
  await page.keyboard.press('Escape');
  await expect(opened(page)).toBeHidden();
  await expect(goal(page)).toBeFocused();
});

test('a found word can be read in the letter, and its ending is still open', async ({ page }) => {
  await atHarbour(page);
  await change(page, { ...AFTER_NIGHT_2, night: 4, reached: 4, found: ['ombeen'] });
  await page.reload();
  await goal(page, 1).click();
  await expect(opened(page).locator('.found')).toHaveText('sea');
  await expect(opened(page).locator('.open')).toHaveText('-en');
  await expect(opened(page)).not.toContainText('ombeen');
  await press(page, 'Close');
  expect((await saved(page)).found).toEqual(['ombeen']);
});

test('the top row has room for the message, the letter and Settings', async ({ page }) => {
  await atHarbour(page);
  // As long as the longest message of the first two nights
  await page.locator('.message').evaluate((m) => {
    m.textContent = 'It remembers 4 words back, and it has never read these words in this order.';
  });
  const boxes = await Promise.all(
    [page.locator('.message'), goal(page), page.getByRole('button', { name: 'Settings' })].map(
      async (l) => (await l.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 },
    ),
  );
  for (const [i, a] of boxes.entries()) {
    expect(a.width).toBeGreaterThan(40);
    for (const b of boxes.slice(i + 1)) {
      const apart =
        a.x + a.width <= b.x ||
        b.x + b.width <= a.x ||
        a.y + a.height <= b.y ||
        b.y + b.height <= a.y;
      expect(apart, `${JSON.stringify(a)} and ${JSON.stringify(b)}`).toBe(true);
    }
  }
  expect(boxes[0]?.height).toBeLessThan(120);
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
});
