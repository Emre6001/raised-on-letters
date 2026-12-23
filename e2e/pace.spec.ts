import { expect, type Page, test } from '@playwright/test';
import { withQuarrel } from './hands';
import { tearByDragging } from './helpers';

// These run at normal speed: they are about time.

const firstEnvelope = async (page: Page, touch: boolean) => {
  await withQuarrel(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.locator('.words').waitFor();
  await tearByDragging(page, 'house', touch);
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
  await withQuarrel(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue' }).click();
  const message = page.locator('.message');
  await expect(message).toContainText('one letter at a time');
  const from = Date.now();
  await expect(message).toContainText('Drag across', { timeout: 9000 });
  expect(Date.now() - from).toBeGreaterThan(3500);
});

test('the letters keep showing how to drag until the player does', async ({ page }) => {
  await withQuarrel(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue' }).click();
  const lit = page.locator('.ch.show');
  await expect(lit).toHaveCount(5, { timeout: 12000 });
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(900);
    // It starts over now and then, but never stays dark
    await expect(lit.first()).toBeVisible({ timeout: 700 });
  }
  const word = await page.locator('.word').boundingBox();
  if (!word) throw new Error('No word');
  await page.mouse.move(word.x + 12, word.y + word.height / 2);
  await page.mouse.down();
  await expect(lit).toHaveCount(0);
  await page.mouse.up();
  await expect(lit).toHaveCount(5, { timeout: 6000 });
});
