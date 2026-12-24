import { expect, type Page, test } from '@playwright/test';
import { AFTER_NIGHT_2, atHarbour, change, press } from './hands';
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
  await change(page, AFTER_NIGHT_2);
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

test('after Night 3 all three pages are there', async ({ page }) => {
  await atHarbour(page);
  await change(page, { ...AFTER_NIGHT_2, night: 4, reached: 4 });
  await page.reload();
  await press(page, 'Clerk’s notebook');
  await expect(book(page)).toContainText('Word embeddings from company');
  await expect(book(page)).toContainText('ombe sea 0.84');
  await expect(book(page).getByRole('link')).toHaveAttribute('href', /1607\.06520/);
  // Three nights and the way out fit side by side
  await expect(page.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 });
  expect(await book(page).evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  await press(page, 'Night 2');
  await expect(book(page)).toContainText('N-gram language model');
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
