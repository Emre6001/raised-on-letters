import { expect, type Page, test } from '@playwright/test';
import { atHarbour, press } from './hands';
import { sidewaysScroll } from './helpers';

const book = (page: Page) => page.getByRole('dialog', { name: 'Clerk’s notebook' });

test('between nights the notebook can be read, and closing it changes nothing', async ({
  page,
}) => {
  await atHarbour(page);
  await page.reload();
  await press(page, 'Clerk’s notebook');
  await expect(book(page)).toContainText('Subword tokenization');
  await expect(book(page)).toContainText('most_common');
  await expect(book(page).getByRole('link')).toHaveAttribute('href', /aclanthology/);
  // Night 2 is still to come, so its page is not there yet
  await expect(book(page)).not.toContainText(/n-gram/i);
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  await page.keyboard.press('Escape');
  await expect(book(page)).toBeHidden();
  await expect(page.getByRole('button', { name: 'Go to the harbour' })).toBeVisible();
});

test('after Night 2 both pages are there', async ({ page }) => {
  await atHarbour(page, 3);
  await page.evaluate(() => {
    const key = 'raised-on-letters';
    const save = JSON.parse(localStorage[key]);
    localStorage[key] = JSON.stringify({ ...save, night: 'done', bestLine: 'the boat is late' });
  });
  await page.reload();
  await press(page, 'Clerk’s notebook');
  await expect(book(page)).toContainText('N-gram language model');
  await expect(book(page)).toContainText('temperature');
  await press(page, 'Night 1');
  await expect(book(page)).toContainText('Subword tokenization');
  await press(page, 'Night 2');
  await expect(book(page)).toContainText('N-gram language model');
  await press(page, 'Close');
  await expect(book(page)).toBeHidden();
});

test('the code can be copied', async ({ page, context, browserName }) => {
  // Safari has no such permission: it allows a page to write after a press, and never to read
  const canRead = browserName === 'chromium';
  if (canRead) await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await atHarbour(page);
  await page.reload();
  await press(page, 'Clerk’s notebook');
  await press(page, 'Copy the code');
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  if (canRead)
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Counter');
});
