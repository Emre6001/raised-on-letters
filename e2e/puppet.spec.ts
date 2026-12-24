import { expect, type Page, test } from '@playwright/test';
import type { Mood, Puppet } from '../src/creature/puppet';
import type { Stage } from '../src/engraving/stage';
import { visibleChange } from './helpers';

type Bench = { stage: Stage; puppet: Puppet; bag: HTMLElement };
declare const bench: Bench;

async function open(page: Page, reducedMotion: 'reduce' | 'no-preference') {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion });
  await page.goto('/e2e/pages/puppet.html');
  await page.waitForFunction(() => 'bench' in window);
  await page.evaluate(() => {
    bench.bag.hidden = true;
  });
  return errors;
}

test('each mood looks different, and a still creature stays still', async ({ page }) => {
  test.setTimeout(45_000);
  const errors = await open(page, 'reduce');
  const seen: Buffer[] = [];
  const moods: Mood[] = ['awake', 'sleepy', 'asleep', 'startled', 'proud', 'confused'];
  for (const mood of moods) {
    await page.evaluate(async (m) => {
      bench.puppet.setMood(m);
      // It is drawn in the next frame, and on screen one later
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    }, mood);
    const now = await page.screenshot();
    await page.waitForTimeout(250);
    expect(await visibleChange(page, now, await page.screenshot()), `${mood} is still`).toBe(0);
    for (const [i, other] of seen.entries())
      expect(await visibleChange(page, other, now), `${mood} and ${moods[i]}`).toBeGreaterThan(50);
    seen.push(now);
  }
  expect(errors).toEqual([]);
});

test('with motion it breathes, and it climbs out of the bag', async ({ page }) => {
  const errors = await open(page, 'no-preference');
  const first = await page.screenshot();
  await page.waitForTimeout(900);
  expect(await visibleChange(page, first, await page.screenshot())).toBeGreaterThan(50);
  const [before, after] = await page.evaluate(async () => {
    const from = bench.puppet.mouthAt()[1];
    await bench.puppet.setPlace('floor');
    await new Promise((r) => setTimeout(r, 120));
    return [from, bench.puppet.mouthAt()[1]];
  });
  expect(after).toBeGreaterThan(before + 20);
  expect(errors).toEqual([]);
});
