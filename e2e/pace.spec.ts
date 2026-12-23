import { expect, type Page, test } from '@playwright/test';
import { tearByDragging } from './helpers';

// These run at normal speed: they are about time.

const firstEnvelope = async (page: Page, touch: boolean) => {
  await page.goto('/');
  await page.locator('.words').waitFor();
  await tearByDragging(page, 'house', touch);
  await page.getByRole('heading').waitFor();
  await page.waitForTimeout(1300);
  await page.keyboard.press('Space');
  await page.locator('.envelope').waitFor();
  await page.waitForTimeout(700);
};

test('an envelope opens at an easy pace, however often it is pressed', async ({
  page,
  hasTouch,
}) => {
  await firstEnvelope(page, hasTouch);
  const from = Date.now();
  await page.locator('.envelope').click();
  for (let i = 0; i < 5; i++) {
    await page.waitForTimeout(450);
    await page.locator('.envelope').dispatchEvent('click');
  }
  await expect(page.locator('.envelope')).toHaveCount(0);
  expect(Date.now() - from).toBeGreaterThan(4200);
});

test('the first message can be read before the next one comes', async ({ page }) => {
  await page.goto('/');
  const message = page.locator('.message');
  await expect(message).toContainText('one letter at a time');
  const from = Date.now();
  await expect(message).toContainText('drag across', { timeout: 9000 });
  expect(Date.now() - from).toBeGreaterThan(3500);
});
