import { expect, type Page, test } from '@playwright/test';
import { AFTER_NIGHT_4, atDesk, press, saved, startFrom } from './hands';
import { sidewaysScroll } from './helpers';

const drawers = (page: Page) => page.locator('.drawer');

test('the page between nights names what is waiting, and every night can be played again', async ({
  page,
}) => {
  await startFrom(page, { ...AFTER_NIGHT_4, desk: ['strict'] });
  await expect(page.locator('.title')).toContainText(
    'Still waiting at the customs desk: “Mail from Turkey” and “Your own message”.',
  );
  await press(page, 'Play a night again');
  for (const n of [1, 2, 3, 4])
    await expect(page.getByRole('button', { name: `Night ${n}` })).toBeVisible();
  await press(page, 'Back');
  await expect(page.getByRole('button', { name: 'Go to the customs desk' })).toBeVisible();
});

test('with everything opened it asks for nothing more', async ({ page }) => {
  await startFrom(page, { ...AFTER_NIGHT_4, desk: ['own', 'turkey', 'strict'] });
  await expect(page.locator('.title')).toContainText('you have seen the whole customs desk');
  await expect(page.locator('.title')).not.toContainText('waiting');
  await expect(page.getByRole('button', { name: 'Go to the customs desk' })).toBeVisible();
});

test('the desk has three drawers, and an opened one has a postmark', async ({ page }) => {
  const errors = await atDesk(page, ['strict']);
  await expect(drawers(page)).toHaveCount(3);
  for (const name of ['Mail from Turkey', 'How strict should it be? (opened)', 'Your own message'])
    await expect(page.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.drawer .postmark')).toHaveCount(1);
  await expect(page.locator('.message')).toHaveText('Open them in any order.');
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

for (const way of ['Escape', 'the button', 'a reload'])
  test(`${way} leads from the desk to the page between nights`, async ({ page }) => {
    await atDesk(page, ['own']);
    const before = await saved(page);
    if (way === 'Escape') await page.keyboard.press('Escape');
    else if (way === 'a reload') await page.reload();
    else await press(page, 'Leave the desk');
    await expect(page.getByRole('button', { name: 'Go to the customs desk' })).toBeVisible();
    expect(await saved(page)).toEqual(before);
    await press(page, 'Go to the customs desk');
    await expect(drawers(page)).toHaveCount(3);
  });
