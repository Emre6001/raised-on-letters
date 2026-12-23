import { expect, test } from '@playwright/test';
import { chooseQuarrel, letter, press } from './hands';

const BUILT = 'http://localhost:5175/';

test('the finished game is small, quick, and only talks to its own site', async ({ page }) => {
  let bytes = 0;
  const elsewhere: string[] = [];
  const waiting: Promise<void>[] = [];
  page.on('request', (r) => {
    if (/^http/.test(r.url()) && !r.url().startsWith(BUILT)) elsewhere.push(r.url());
  });
  page.on('response', (r) => {
    waiting.push(
      r.body().then(
        (b) => {
          bytes += b.length;
        },
        () => {},
      ),
    );
  });
  const started = Date.now();
  await page.goto(BUILT);
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  expect(Date.now() - started).toBeLessThan(3000);
  await press(page, 'Start');
  await press(page, 'Skip');
  await chooseQuarrel(page);
  await expect(letter(page, 'lighthouse')).toBeAttached();
  await Promise.all(waiting);
  expect(bytes).toBeGreaterThan(300_000);
  expect(bytes).toBeLessThan(2_000_000);
  expect(elsewhere).toEqual([]);
});
