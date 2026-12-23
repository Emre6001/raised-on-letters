import { expect, type Page, test } from '@playwright/test';

type Bench = {
  webgl: boolean;
  frameMs: number;
  backgroundMs: number;
  compare(): [number, number][];
};

async function open(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/e2e/pages/engraving.html');
  await page.locator('#out').waitFor();
  expect(errors).toEqual([]);
}
const bench = (page: Page) =>
  page.evaluate(() => {
    const b = (window as unknown as { bench: Bench }).bench;
    return { webgl: b.webgl, frameMs: b.frameMs, spots: b.compare() };
  });

test('the shader shades like the formula it copies', async ({ page }, info) => {
  await open(page);
  const { webgl, spots, frameMs } = await bench(page);
  info.annotations.push({ type: 'frame ms', description: frameMs.toFixed(2) });
  expect(webgl).toBe(true);
  for (const [drawn, plain] of spots) expect(Math.abs(drawn - plain)).toBeLessThan(0.12);
  const shades = spots.map(([drawn]) => drawn);
  expect(Math.max(...shades) - Math.min(...shades)).toBeGreaterThan(0.2);
});

test('without WebGL an engraved creature still appears', async ({ page }) => {
  await page.addInitScript(() => {
    for (const type of [HTMLCanvasElement, OffscreenCanvas]) {
      const original = type.prototype.getContext as (...a: unknown[]) => unknown;
      type.prototype.getContext = function (this: unknown, kind: string, ...rest: unknown[]) {
        return kind.startsWith('webgl') ? null : original.call(this, kind, ...rest);
      } as never;
    }
  });
  await open(page);
  const { webgl, spots } = await bench(page);
  expect(webgl).toBe(false);
  for (const [drawn] of spots) expect(drawn).toBeGreaterThan(0.05);
});
