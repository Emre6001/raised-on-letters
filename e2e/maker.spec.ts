import { expect, type Page, test } from '@playwright/test';
import type { SavedCreature } from '../src/creature/creature';
import { type Point, sidewaysScroll, visibleChange, watchErrors } from './helpers';

const open = async (page: Page) => {
  const errors = watchErrors(page);
  await page.goto('/e2e/pages/maker.html');
  await expect(pad(page)).toBeVisible();
  return errors;
};
const pad = (page: Page) => page.locator('.pad');
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const made = async (page: Page) => {
  await page.waitForFunction(() => 'made' in window, null, { timeout: 5000 });
  return page.evaluate(
    () => (window as unknown as { made: SavedCreature & { strokes: [number, number][][] } }).made,
  );
};
/** Draws a line through points given as shares of the pad. */
async function line(page: Page, points: [number, number][], touch: boolean) {
  await pad(page).scrollIntoViewIfNeeded();
  const box = await pad(page).boundingBox();
  if (!box) throw new Error('No pad');
  const at = ([x, y]: [number, number]): Point => ({
    x: box.x + x * box.width,
    y: box.y + y * box.height,
  });
  if (touch) {
    const cdp = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Point[]) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await send('touchStart', [at(points[0] as [number, number])]);
    for (const p of points.slice(1)) await send('touchMove', [at(p)]);
    await send('touchEnd', []);
    return;
  }
  const start = at(points[0] as [number, number]);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  for (const p of points.slice(1)) await page.mouse.move(at(p).x, at(p).y);
  await page.mouse.up();
}
const body = Array.from({ length: 25 }, (_, i): [number, number] => [
  0.5 + 0.28 * Math.cos((i / 24) * 6.283),
  0.42 + 0.22 * Math.sin((i / 24) * 6.283),
]);
const draw = async (page: Page, touch: boolean) => {
  await line(page, body, touch);
  await line(
    page,
    [
      [0.38, 0.6],
      [0.38, 0.85],
    ],
    touch,
  );
  await line(
    page,
    [
      [0.62, 0.6],
      [0.62, 0.85],
    ],
    touch,
  );
};

test('draw, finish, name it, choose a card', async ({ page, hasTouch }) => {
  const errors = await open(page);
  await expect(page.getByRole('button', { name: "I'm finished" })).toBeDisabled();
  await draw(page, hasTouch);
  await press(page, "I'm finished");
  const box = page.locator('.result');
  await expect(box).toBeVisible();
  const first = await box.screenshot();
  await page.waitForTimeout(900);
  expect(await visibleChange(page, first, await box.screenshot()), 'it breathes').toBeGreaterThan(
    20,
  );

  await press(page, 'Keep it');
  await expect(page.getByRole('radio')).toHaveCount(6);
  await expect(page.getByRole('radio', { name: /No quirk/ })).toBeChecked();
  await press(page, 'Start Night 1');
  await expect(page.getByRole('alert')).toContainText('name');
  await page.getByLabel('Its name').fill('Mırıl');
  await press(page, 'Start Night 1');
  await expect(page.getByRole('alert')).toContainText('one word');
  await page.getByLabel(/sentences about it/).fill('It likes rain.');
  await page.locator('.card', { hasText: 'Forgetful' }).click();
  await press(page, 'Start Night 1');
  const creature = await made(page);
  expect(creature).toMatchObject({ name: 'Mırıl', about: 'It likes rain.', quirk: 'forgetful' });
  expect(creature.strokes).toHaveLength(3);
  await expect(page.locator('.maker')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('changing the drawing keeps every line; undo takes one; start over takes all', async ({
  page,
  hasTouch,
}) => {
  await open(page);
  const lines = () => pad(page).getAttribute('data-lines');
  await draw(page, hasTouch);
  await press(page, "I'm finished");
  await press(page, 'Change the drawing');
  expect(await lines()).toBe('3');
  await press(page, 'Undo');
  expect(await lines()).toBe('2');
  await press(page, 'Start over');
  expect(await lines()).toBe('0');
  await expect(page.getByRole('button', { name: "I'm finished" })).toBeDisabled();
});

test('clicking the creature moves its eye, and it stays on the body', async ({
  page,
  hasTouch,
}) => {
  await open(page);
  await draw(page, hasTouch);
  await press(page, "I'm finished");
  await press(page, 'Keep it');
  await press(page, 'Back');
  const box = await page.locator('.result').boundingBox();
  if (!box) throw new Error('No result');
  await page.mouse.click(box.x + box.width * 0.62, box.y + box.height * 0.45);
  await press(page, 'Keep it');
  await page.getByLabel('Its name').fill('Ada');
  await page.getByLabel(/sentences about it/).fill('Hello.');
  await press(page, 'Start Night 1');
  const creature = (await made(page)) as unknown as { eye: [number, number] };
  expect(creature.eye[0]).toBeGreaterThan(245);
  expect(creature.eye[1]).toBeGreaterThan(90);
  expect(creature.eye[1]).toBeLessThan(310);
});

test('a ready-made creature needs only the keyboard', async ({ page }) => {
  await open(page);
  const tabTo = async (name: string) => {
    for (let i = 0; i < 30; i++) {
      const label = await page.evaluate(() => {
        const { activeElement } = document;
        if (activeElement === document.body) return null;
        return activeElement?.getAttribute('aria-label') ?? activeElement?.textContent;
      });
      if (label?.includes(name)) return;
      await page.keyboard.press('Tab');
    }
    throw new Error(`Cannot reach ${name}`);
  };
  await tabTo('Tib');
  await page.keyboard.press('Enter');
  await tabTo('Keep it');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Its name')).toHaveValue('Tib');
  await expect(page.getByRole('radio')).toHaveCount(0);
  await tabTo('Start Night 1');
  await page.keyboard.press('Enter');
  expect(await made(page)).toMatchObject({ name: 'Tib', quirk: 'forgetful', readymade: 'tib' });
});

test('a ready-made creature shows its quirk before and after it is picked', async ({ page }) => {
  await open(page);
  const quirks = {
    Pell: 'Steady',
    Tib: 'Forgetful',
    Quarrel: 'Risk-taker',
    'Old Crate': 'Repeater',
  };
  for (const [name, quirk] of Object.entries(quirks))
    await expect(page.locator('.thumb', { hasText: name })).toContainText(quirk);
  await page.locator('.thumb', { hasText: 'Pell' }).click();
  const line = page.locator('.showing .quirk');
  await expect(line).toHaveText('Steady: takes its time over everything.');
  await expect(line).toBeInViewport({ ratio: 1 });
  await press(page, 'Keep it');
  await expect(line).toBeVisible();
  await press(page, 'Back');
  await press(page, 'Draw my own');
  await expect(line).toBeHidden();
});

test('every ready-made creature can be looked at in turn', async ({ page }) => {
  const errors = await open(page);
  const seen: Buffer[] = [];
  for (const name of ['Pell', 'Tib', 'Quarrel', 'Old Crate']) {
    const thumb = page.getByRole('button', { name: new RegExp(`^${name}`) });
    if (!(await thumb.isVisible())) await press(page, 'Draw my own');
    await thumb.click();
    await page.waitForTimeout(300);
    const now = await page.locator('.result').screenshot();
    for (const other of seen) expect(await visibleChange(page, other, now)).toBeGreaterThan(300);
    seen.push(now);
  }
  expect(errors).toEqual([]);
});

test('a hidden quirk is never written on the page', async ({ page, hasTouch }) => {
  await open(page);
  await draw(page, hasTouch);
  await press(page, "I'm finished");
  await press(page, 'Keep it');
  await page.getByLabel('Its name').fill('Ada');
  await page.getByLabel(/sentences about it/).fill('Hello.');
  await page.locator('.card', { hasText: 'Surprise me' }).click();
  await press(page, 'Start Night 1');
  const { card, quirk } = await made(page);
  expect(card).toBe('surprise');
  expect(await page.locator('main').innerHTML()).not.toContain(quirk);
});

test('fast drawing stays smooth', async ({ page }) => {
  await open(page);
  const slowest = await page.evaluate(async () => {
    const area = document.querySelector('.pad') as HTMLElement;
    const { left, top, width } = area.getBoundingClientRect();
    const fire = (type: string, i: number) =>
      area.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 1,
          isPrimary: true,
          bubbles: true,
          clientX: left + width * (0.5 + 0.4 * Math.cos(i * 0.7)),
          clientY: top + width * (0.5 + 0.4 * Math.sin(i * 1.1)),
        }),
      );
    area.setPointerCapture = () => {};
    fire('pointerdown', 0);
    const work: number[] = [];
    for (let frame = 0; frame < 20; frame++) {
      const from = performance.now();
      for (let i = 0; i < 10; i++) fire('pointermove', frame * 10 + i);
      work.push(performance.now() - from);
      await new Promise(requestAnimationFrame);
    }
    fire('pointerup', 200);
    return Math.max(...work);
  });
  expect(slowest).toBeLessThan(33);
});

test('fits the screen at every step', async ({ page, hasTouch }) => {
  await page.setViewportSize(hasTouch ? { width: 375, height: 667 } : { width: 1000, height: 560 });
  await open(page);
  const check = async (button: string) => {
    expect(await sidewaysScroll(page), button).toBeLessThanOrEqual(0);
    await expect(page.getByRole('button', { name: button })).toBeInViewport({ ratio: 1 });
  };
  await check("I'm finished");
  await draw(page, hasTouch);
  await press(page, "I'm finished");
  await check('Keep it');
  await press(page, 'Start over');
  await page.locator('.thumb', { hasText: 'Old Crate' }).click();
  await check('Keep it');
});
