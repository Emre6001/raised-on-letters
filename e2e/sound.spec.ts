import { expect, type Page, test } from '@playwright/test';
import { withQuarrel } from './hands';
import { watchErrors } from './helpers';

declare global {
  interface Window {
    loudest: number;
  }
}

/** Listens to what really reaches the speakers. */
const listen = (page: Page) =>
  page.addInitScript(() => {
    window.loudest = 0;
    const connect = AudioNode.prototype.connect as (...a: unknown[]) => AudioNode;
    AudioNode.prototype.connect = function (this: AudioNode, ...to: unknown[]) {
      if (to[0] instanceof AudioDestinationNode) {
        const meter = new AnalyserNode(this.context, { fftSize: 8192 });
        const samples = new Float32Array(8192);
        connect.call(this, meter);
        setInterval(() => {
          meter.getFloatTimeDomainData(samples);
          for (const s of samples) window.loudest = Math.max(window.loudest, Math.abs(s));
        }, 80);
      }
      return connect.apply(this, to);
    } as typeof AudioNode.prototype.connect;
  });

const NAMES = ['Voices', 'Game sounds', 'Music'];

/** Opens the game at its first page with only these switches on. */
async function only(page: Page, on: string[]) {
  await listen(page);
  await withQuarrel(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  for (const name of NAMES) await page.getByLabel(name).setChecked(on.includes(name));
  await page.getByRole('button', { name: 'Close' }).click();
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    window.loudest = 0;
  });
}
const heard = (page: Page, ms: number) =>
  page.waitForTimeout(ms).then(() => page.evaluate(() => window.loudest));
/** Pokes the creature so that it talks, then lets the first scrap arrive. */
async function play(page: Page) {
  await page.locator('.poke').click();
  const poked = await heard(page, 1500);
  await page.evaluate(() => {
    window.loudest = 0;
  });
  await page.getByRole('button', { name: 'Continue' }).click();
  return { poked, nibbled: await heard(page, 4000) };
}

test('all switches off: silence', async ({ page }) => {
  const errors = watchErrors(page);
  await only(page, []);
  const { poked, nibbled } = await play(page);
  expect(poked).toBeLessThan(0.0005);
  expect(nibbled).toBeLessThan(0.0005);
  expect(errors).toEqual([]);
});

test('only voices: it talks, and the paper is silent', async ({ page }) => {
  await only(page, ['Voices']);
  const { poked, nibbled } = await play(page);
  expect(poked).toBeGreaterThan(0.02);
  expect(nibbled).toBeLessThan(0.0005);
});

test('only game sounds: the paper is heard, and it talks silently', async ({ page }) => {
  await only(page, ['Game sounds']);
  const { poked, nibbled } = await play(page);
  expect(poked).toBeLessThan(0.0005);
  expect(nibbled).toBeGreaterThan(0.01);
});

test('only music: it plays by itself, softly, and comes back after switching', async ({ page }) => {
  await only(page, ['Music']);
  const soft = await heard(page, 4000);
  expect(soft).toBeGreaterThan(0.004);
  expect(soft).toBeLessThan(0.12);
  const flip = async (on: boolean) => {
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByLabel('Music').setChecked(on);
    await page.waitForTimeout(700);
    await page.evaluate(() => {
      window.loudest = 0;
    });
    const level = await heard(page, 3500);
    await page.getByRole('button', { name: 'Close' }).click();
    return level;
  };
  expect(await flip(false)).toBeLessThan(0.0005);
  expect(await flip(true)).toBeGreaterThan(0.004);
});

test('the customs office is heard with the game sounds, and only with them', async ({ page }) => {
  const eight = async () => {
    await page.evaluate(async () => {
      window.loudest = 0;
      const file = '/src/audio/sound.ts';
      const { sound } = (await import(file)) as typeof import('../src/audio/sound');
      for (const name of [
        'tray',
        'sack',
        'mark',
        'ticks',
        'pair',
        'twine',
        'drawer',
        'ember',
      ] as const)
        sound[name]();
    });
    return heard(page, 1300);
  };
  await only(page, ['Game sounds']);
  expect(await eight()).toBeGreaterThan(0.05);
  await only(page, []);
  expect(await eight()).toBeLessThan(0.0005);
});
