import { expect, type Page, test } from '@playwright/test';
import {
  atHarbour,
  dial,
  dragBetween,
  hole,
  loose,
  message,
  press,
  QUARREL,
  saved,
  spot,
  weather,
  write,
} from './hands';
import { sidewaysScroll } from './helpers';

const lit = (page: Page) => page.locator('.lit').allTextContents();

/** From the first washed-out letter to the storm. `tie` is how the player lays a rope. */
async function toTheStorm(page: Page, tie: (hole: number, word: string) => Promise<void>) {
  await tie(0, 'hat');
  await expect(hole(page, 0)).toHaveText('hat');
  await expect(message(page)).toContainText('3 times');
  await tie(1, 'boat');
  await expect(hole(page, 1)).toHaveText('boat');
  await tie(2, 'harbour');
  await press(page, 'Next letter');

  await dial(page, 4);
  await write(page);
  await expect(message(page)).toContainText('5 of 5');
  await press(page, 'Next letter');

  await write(page);
  await expect(message(page)).toContainText('never read');
  await dial(page, 2);
  await write(page);
  await expect(message(page)).toContainText('5 of 5');
  await press(page, 'Into the storm');
}

test('the whole night, by hand', async ({ page, hasTouch }) => {
  test.setTimeout(120_000);
  const errors = await atHarbour(page);
  await toTheStorm(page, (h, word) =>
    dragBetween(page, hole(page, h), loose(page, word), hasTouch),
  );
  await dial(page, 0.6);
  await weather(page);
  const card = page.getByRole('button', { name: /^Keep/ }).nth(1);
  const line = (await card.locator('.line').textContent())?.trim();
  await card.click();
  await expect(page.locator('.ending')).toContainText('one piece at a time');
  // The night counts from here, also when the page is closed now
  expect(await saved(page)).toMatchObject({ night: 3, reached: 3, bestLine: line });
  await press(page, 'Leave the harbour');
  await expect(page.getByRole('img', { name: line ?? 'x' })).toBeVisible();
  await press(page, 'Close');
  await expect(page.getByText('Night 2 is over.')).toBeVisible();
  expect(await saved(page)).toMatchObject({ night: 3, reached: 3, bestLine: line });
  await page.reload();
  await press(page, 'See your stamp');
  await expect(page.getByRole('img', { name: line ?? 'x' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('only the keyboard finishes the night', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await atHarbour(page);
  const tie = async (h: number, word: string) => {
    const gap = hole(page, h);
    for (let i = 0; i < 30; i++) {
      if (await gap.evaluate((g) => g === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    for (let i = 0; i < 8; i++) {
      if ((await page.locator('.afloat.aimed').allTextContents())[0] === word) break;
      await page.keyboard.press('ArrowRight');
    }
    await page.keyboard.press('Enter');
  };
  await toTheStorm(page, tie);
  await dial(page, 0.6);
  await weather(page);
  await page.getByRole('button', { name: /^Keep/ }).first().press('Enter');
  await expect(page.locator('.ending')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a rope can start at either end, and a tap at each end is enough', async ({
  page,
  hasTouch,
}) => {
  await atHarbour(page);
  await dragBetween(page, loose(page, 'hat'), hole(page, 0), hasTouch);
  await expect(hole(page, 0)).toHaveText('hat');
  await expect(page.locator('.night2[data-busy="no"]')).toBeAttached();
  const poke = async (target: ReturnType<typeof hole>) => {
    const { x, y } = await spot(target);
    await (hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  };
  await poke(hole(page, 1));
  await poke(loose(page, 'boat'));
  await expect(hole(page, 1)).toHaveText('boat');
});

test('words it never read together let the rope slip', async ({ page, hasTouch }) => {
  await atHarbour(page);
  await dragBetween(page, hole(page, 0), loose(page, 'bell'), hasTouch);
  await expect(message(page)).toContainText('No harbour letter has “my bell”');
  await expect(hole(page, 0)).toHaveText('');
  await expect(loose(page, 'bell')).toBeVisible();
});

test('the hint rope keeps moving until the player lays one', async ({ page, hasTouch }) => {
  await atHarbour(page);
  await expect(page.locator('.rope.ghost')).toHaveCount(1);
  await page.waitForTimeout(2500);
  await expect(page.locator('.rope.ghost')).toHaveCount(1);
  await dragBetween(page, hole(page, 0), loose(page, 'bell'), hasTouch);
  await expect(page.locator('.rope.ghost')).toHaveCount(0);
});

test('the dial lights up exactly the words it looks at', async ({ page }) => {
  await atHarbour(page, 2);
  await dial(page, 1);
  expect(await lit(page)).toEqual(['the']);
  await dial(page, 3);
  expect(await lit(page)).toEqual(['uncle', 'says', 'the']);
});

test('looking back too far, the ropes hang loose on a new letter', async ({ page }) => {
  await atHarbour(page, 2);
  await dial(page, 4);
  await write(page);
  await expect(message(page)).toContainText('never read');
  await expect(page.locator('.rope.limp')).toHaveCount(5);
  await expect(page.getByRole('button', { name: 'Into the storm' })).toHaveCount(0);
});

test('a wild storm snaps ropes, and shows where', async ({ page }) => {
  await atHarbour(page, 3);
  await dial(page, 2);
  await write(page, 'Write three postcards');
  await expect(message(page)).toContainText('snapped');
  expect(await page.locator('.snapped').count()).toBeGreaterThan(2);
  await expect(page.getByRole('button', { name: /^Keep/ })).toHaveCount(0);
});

test('hints go from a glance to showing the answer', async ({ page }) => {
  await atHarbour(page);
  await press(page, 'Hint');
  await expect(message(page)).not.toContainText('hat');
  await press(page, 'Hint');
  await expect(message(page)).not.toContainText('hat');
  await press(page, 'Hint');
  await expect(message(page)).toContainText('“hat”');
});

test('coming back continues at the same letter', async ({ page }) => {
  await atHarbour(page, 1);
  await write(page);
  await press(page, 'Next letter');
  await expect(page.locator('.sheet')).toContainText('My uncle says');
  await page.reload();
  await press(page, 'Continue');
  await expect(page.locator('.sheet')).toContainText('My uncle says');
});

for (const [step, name] of [
  'Hint',
  'Let it write',
  'Let it write',
  'Write three postcards',
].entries())
  test(`step ${step} fits the screen`, async ({ page, hasTouch }) => {
    await page.setViewportSize(
      hasTouch ? { width: 375, height: 667 } : { width: 1000, height: 560 },
    );
    await atHarbour(page, step);
    if (step === 3) {
      // The longest postcards there are
      await dial(page, 2);
      await write(page, name);
    }
    expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
    await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
  });

test('the creature stands on the pier on every screen', async ({ page, hasTouch }) => {
  const [first, then] = hasTouch
    ? [
        { width: 375, height: 667 },
        { width: 412, height: 915 },
      ]
    : [
        { width: 1280, height: 760 },
        { width: 700, height: 800 },
      ];
  const standing = () =>
    page.evaluate(() => {
      const feet = document.querySelector('.corner')?.getBoundingClientRect().bottom ?? 0;
      const { top, bottom } = document.querySelector<HTMLElement>('.sea')?.dataset ?? {};
      return feet - 8 > Number(top) && feet - 8 < Number(bottom);
    });
  await page.setViewportSize(first);
  await atHarbour(page);
  await expect.poll(standing).toBe(true);
  // The page between nights has no bar at the bottom
  await page.reload();
  await expect(page.getByRole('button', { name: 'Go to the harbour' })).toBeVisible();
  await expect.poll(standing).toBe(true);
  await press(page, 'Go to the harbour');
  await expect(page.locator('.night2[data-busy="no"]')).toBeAttached({ timeout: 10_000 });
  await page.setViewportSize(then);
  await expect.poll(standing).toBe(true);
});

test('turning the dial after the right answer means writing again', async ({ page }) => {
  test.setTimeout(40_000);
  await atHarbour(page, 2);
  await dial(page, 2);
  await write(page);
  const go = page.getByRole('button', { name: 'Into the storm' });
  await expect(go).toBeVisible();
  await dial(page, 4);
  await expect(go).toHaveCount(0);
  await write(page);
  await expect(message(page)).toContainText('never read');
  await expect(go).toHaveCount(0);
});

test('the stamp stays within reach while a night is played again', async ({ page }) => {
  await atHarbour(page, 1);
  await page.evaluate(() => {
    const save = JSON.parse(localStorage['raised-on-letters']);
    localStorage['raised-on-letters'] = JSON.stringify({ ...save, bestLine: 'a gull in fog' });
  });
  await page.reload();
  await press(page, 'See your stamp');
  await expect(page.getByRole('img', { name: 'a gull in fog' })).toBeVisible();
});

/** A game whose very first storm passes although a rope snapped. */
const tornButPassed = (page: Page, daring: number) =>
  page.evaluate(
    async ({ about, daring }) => {
      const at = (path: string) => import(/* @vite-ignore */ path);
      const { act2, startNight2 } = await at('/src/rules/night2.ts');
      const { dials } = await at('/src/rules/quirks.ts');
      for (let seed = 1; seed < 500; seed++) {
        let s = startNight2({ dials: dials('steady'), about, seed, step: 'storm' });
        s = act2(s, { type: 'daring', value: daring }).state;
        s = act2(s, { type: 'write' }).state;
        const torn = s.cards.reduce((sum: number, c: { broken: number }) => sum + c.broken, 0);
        if (!s.passed || !torn) continue;
        const save = JSON.parse(localStorage['raised-on-letters']);
        localStorage['raised-on-letters'] = JSON.stringify({ ...save, seed });
        return torn;
      }
      throw new Error('No such storm');
    },
    { about: QUARREL.about, daring },
  );

test('postcards with a torn rope are not said to hold', async ({ page }) => {
  test.setTimeout(40_000);
  await atHarbour(page, 3);
  const torn = await tornButPassed(page, 0.9);
  await page.reload();
  await press(page, 'Continue');
  await dial(page, 0.9);
  await write(page, 'Write three postcards');
  await expect(page.locator('.postcards .snapped')).toHaveCount(torn);
  await expect(message(page)).toContainText(torn > 1 ? '2 ropes snapped' : 'one rope snapped');
});

test('nothing can be pressed before the letter has landed, on slow devices too', async ({
  page,
}) => {
  await page.addInitScript(() => {
    addEventListener('DOMContentLoaded', () => {
      const slow = document.createElement('style');
      slow.textContent = '.unfold { animation-duration: 2.2s !important; }';
      document.head.append(slow);
    });
  });
  await atHarbour(page);
  const moving = await page
    .locator('.sheet')
    .evaluate((sheet) => sheet.getAnimations().filter((a) => a.playState === 'running').length);
  expect(moving).toBe(0);
});
