import { expect, type Page, test } from '@playwright/test';
import { watchErrors } from './helpers';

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

test('closing one stage leaves the other one working', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/e2e/pages/engraving.html');
  await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { createStage } = await load('/src/engraving/stage.ts');
    const { pell } = await load('/src/creature/readymade/pell.ts');
    const open = async () => {
      const host = document.createElement('div');
      host.style.cssText = 'width:200px;height:200px';
      document.body.append(host);
      const stage = await createStage(host);
      let figure = stage.addFigure(pell(), '#A3183A');
      const pupil = { x: 0, y: 0, size: 7, shut: false };
      const at = { x: 100, y: 190, scale: 0.4, stretch: [1, 1], angle: 0, mask: 0, mouth: 1 };
      /** A new figure makes the stage sort out again what it draws together. */
      const swap = () => {
        figure.destroy();
        figure = stage.addFigure(pell(), '#A3183A');
        figure.draw({ ...at, pupil });
        stage.renderNow();
      };
      return { stage, swap };
    };
    const [stays, closes] = [await open(), await open()];
    // The other one closes before it has drawn anything, as when someone is very quick
    for (let i = 0; i < 3; i++) stays.swap();
    closes.stage.destroy();
    for (let i = 0; i < 3; i++) stays.swap();
  });
  expect(errors).toEqual([]);
});
