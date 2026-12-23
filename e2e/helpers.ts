import { expect, type Locator, type Page } from '@playwright/test';

export type Point = { x: number; y: number };

export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** Drags with a finger where the browser has one, otherwise with the mouse. */
export async function drag(page: Page, from: Point, to: Point, touch: boolean, steps = 8) {
  const points = Array.from({ length: steps }, (_, i) => ({
    x: from.x + ((to.x - from.x) * (i + 1)) / steps,
    y: from.y + ((to.y - from.y) * (i + 1)) / steps,
  }));
  if (!touch) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (const p of points) await page.mouse.move(p.x, p.y);
    return () => page.mouse.up();
  }
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Point[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [from]);
  for (const p of points) await send('touchMove', [p]);
  return () => send('touchEnd', []);
}

export async function middle(target: Locator): Promise<Point> {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error('Not on the page');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** The first and last letter of a piece, wherever it first appears in the letter. */
export async function lettersOf(page: Page, piece: string): Promise<[Locator, Locator]> {
  const words = await page.locator('.word').allTextContents();
  const word = words.findIndex((w) => w.toLowerCase().includes(piece));
  expect(word, `"${piece}" is on the letter`).toBeGreaterThanOrEqual(0);
  const start = (words[word] as string).toLowerCase().indexOf(piece);
  const letters = page.locator('.word').nth(word).locator('.ch');
  return [letters.nth(start), letters.nth(start + piece.length - 1)];
}

export async function tearByDragging(page: Page, piece: string, touch: boolean) {
  const [first, last] = await lettersOf(page, piece);
  const release = await drag(page, await middle(first), await middle(last), touch);
  await release();
}

export const sidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
