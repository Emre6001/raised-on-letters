import { expect, type Page, test } from '@playwright/test';
import type { Mood, Puppet } from '../src/creature/puppet';
import type { Stage } from '../src/engraving/stage';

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
  const errors = await open(page, 'reduce');
  const seen = new Set<string>();
  const moods: Mood[] = ['awake', 'sleepy', 'asleep', 'startled', 'proud', 'confused'];
  for (const mood of moods) {
    await page.evaluate((m) => bench.puppet.setMood(m), mood);
    const first = (await page.screenshot()).toString('base64');
    await page.waitForTimeout(250);
    expect((await page.screenshot()).toString('base64') === first, `${mood} is still`).toBe(true);
    seen.add(first);
  }
  expect(seen.size).toBe(moods.length);
  expect(errors).toEqual([]);
});

test('with motion it breathes, and it climbs out of the bag', async ({ page }) => {
  const errors = await open(page, 'no-preference');
  const first = await page.screenshot();
  await page.waitForTimeout(900);
  expect((await page.screenshot()).equals(first)).toBe(false);
  const [before, after] = await page.evaluate(async () => {
    const from = bench.puppet.mouthAt()[1];
    await bench.puppet.setPlace('floor');
    await new Promise((r) => setTimeout(r, 120));
    return [from, bench.puppet.mouthAt()[1]];
  });
  expect(after).toBeGreaterThan(before + 20);
  expect(errors).toEqual([]);
});
