import { expect, test } from '@playwright/test';
import { AFTER_NIGHT_4, chooseQuarrel, letter, press, startFrom } from './hands';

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

test('the finished game brings its credits and licences', async ({ page }) => {
  await page.goto(BUILT);
  await press(page, 'Settings');
  const href = await page.getByRole('link', { name: 'Credits and licences' }).getAttribute('href');
  const answer = await page.request.get(new URL(href ?? '', BUILT).href);
  expect(await answer.text()).toContain('SIL OPEN FONT LICENSE');
});

test('in the finished game a message is sorted on the device, and the model can be saved', async ({
  page,
}) => {
  await startFrom(page, AFTER_NIGHT_4, BUILT);
  await press(page, 'Go to the customs desk');
  await press(page, 'Your own message');
  await page.getByRole('textbox').fill('Click here to verify your account today');
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await press(page, 'Let it sort');
  await expect(page.locator('.own .its')).toHaveText(/^It: /);
  expect(requests.filter((url) => !url.endsWith('/icon.svg'))).toEqual([]);
  const download = page.waitForEvent('download');
  await press(page, 'Download what it learned');
  expect((await download).suggestedFilename()).toBe('mail-sorter.json');
});
