import { expect, type Page, test } from '@playwright/test';
import { drag, lettersOf, middle, sidewaysScroll, watchErrors } from './helpers';

type Bench = {
  tears: string[];
  putBack: string[];
  locked: number;
  opened: number;
  view: object | null;
};
declare const bench: Bench;

const open = async (page: Page, query: string) => {
  const errors = watchErrors(page);
  await page.goto(`/e2e/pages/letter.html?${query}`);
  return errors;
};
const envelope = (page: Page) => page.getByRole('button', { name: /envelope/i });
const paper = (page: Page) => page.locator('.words');
const cut = async (page: Page, share: number, touch: boolean) => {
  const box = await envelope(page).boundingBox();
  if (!box) throw new Error('No envelope');
  const y = box.y + box.height * 0.15;
  const from = { x: box.x + box.width * 0.1, y };
  const release = await drag(page, from, { x: from.x + box.width * share, y }, touch);
  await release();
};
/** On a slow computer the envelope starts flying late. */
const arrived = async (page: Page) => {
  await page.waitForTimeout(800);
  await envelope(page).evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
};

test.describe('cutting', () => {
  test('a drag across the top opens it in 3 to 5 seconds', async ({ page, hasTouch }) => {
    const errors = await open(page, 'mail=1');
    await arrived(page);
    await cut(page, 0.72, hasTouch);
    const from = await page.evaluate(() => performance.now());
    await expect(paper(page)).toBeVisible({ timeout: 8000 });
    const took = (await page.evaluate(() => bench.opened)) - from;
    expect(took).toBeGreaterThan(4000);
    expect(took).toBeLessThan(6500);
    expect(errors).toEqual([]);
  });

  test('a press opens it, and another press does not hurry it', async ({ page }) => {
    await open(page, 'mail=1');
    await arrived(page);
    await envelope(page).click();
    await expect(page.locator('.envelope.open')).toBeVisible();
    const from = await page.evaluate(() => performance.now());
    await envelope(page).dispatchEvent('click');
    await expect(paper(page)).toBeVisible({ timeout: 8000 });
    expect((await page.evaluate(() => bench.opened)) - from).toBeGreaterThan(3500);
  });

  test('Enter opens it', async ({ page }) => {
    await open(page, 'mail=1');
    await arrived(page);
    await envelope(page).focus();
    await page.keyboard.press('Enter');
    await expect(paper(page)).toBeVisible({ timeout: 8000 });
  });

  test('a short drag leaves a cut that can be continued', async ({ page, hasTouch }) => {
    await open(page, 'mail=1');
    await arrived(page);
    await cut(page, 0.2, hasTouch);
    const left = () =>
      page.locator('.slit').evaluate((e) => Number(e.getAttribute('stroke-dashoffset')));
    const once = await left();
    expect(once).toBeGreaterThan(0.5);
    expect(once).toBeLessThan(0.9);
    await page.waitForTimeout(300);
    expect(await left()).toBe(once);
    await cut(page, 0.6, hasTouch);
    await expect(paper(page)).toBeVisible({ timeout: 8000 });
  });
});

test.describe('tearing', () => {
  test('dragging marks every copy, and letting go tears once', async ({ page, hasTouch }) => {
    const errors = await open(page, 'letter=king');
    const [first, last] = await lettersOf(page, 'ing');
    const release = await drag(page, await middle(first), await middle(last), hasTouch);
    await expect(page.locator('.tag')).toHaveText('ing ×6, saves 12');
    await expect(page.locator('.ch.sel')).toHaveCount(3);
    await expect(page.locator('.ch.match')).toHaveCount(18);
    await release();
    expect(await page.evaluate(() => bench.tears)).toEqual(['ing']);
    await expect(page.locator('.ch.match')).toHaveCount(0);
    await expect(page.locator('.tag')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('a full stop caught in the drag is left out', async ({ page, hasTouch }) => {
    await open(page, 'letter=king');
    const ring = page.locator('.word').last().locator('.ch');
    const release = await drag(
      page,
      await middle(ring.nth(1)),
      await middle(ring.nth(4)),
      hasTouch,
    );
    await release();
    expect(await page.evaluate(() => bench.tears)).toEqual(['ing']);
  });

  test('works with only the keyboard', async ({ page }) => {
    await open(page, 'letter=king');
    await page.keyboard.press('Tab');
    await expect(paper(page)).toBeFocused();
    // From "T" to the "i" of "king"
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('Shift+ArrowRight');
    await expect(page.locator('.tag')).toHaveText('ing ×6, saves 12');
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => bench.tears)).toEqual(['ing']);
  });

  test('pressing a gap puts its piece back, a drag across it still tears', async ({
    page,
    hasTouch,
  }) => {
    await open(page, 'letter=king&torn=king');
    const gap = page.locator('.hole .ch');
    await (await drag(page, await middle(gap.nth(1)), await middle(gap.nth(1)), hasTouch))();
    expect(await page.evaluate(() => [bench.putBack, bench.tears])).toEqual([['king'], []]);
    await (await drag(page, await middle(gap.nth(1)), await middle(gap.nth(3)), hasTouch))();
    expect(await page.evaluate(() => [bench.putBack, bench.tears])).toEqual([['king'], ['ing']]);
  });

  test('Enter on a gap puts its piece back', async ({ page }) => {
    await open(page, 'letter=king&torn=king');
    await page.keyboard.press('Tab');
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => [bench.putBack, bench.tears])).toEqual([['king'], []]);
  });

  test('a screen reader finds the letter as normal text', async ({ page }) => {
    await open(page, 'letter=king');
    await expect(page.getByRole('paragraph')).toHaveText(
      'The king is singing and bringing a ring.',
    );
    await expect(paper(page)).toHaveAccessibleName(/letter/i);
  });

  test('a locked letter only says so', async ({ page, hasTouch }) => {
    await open(page, 'letter=wax');
    const letters = page.locator('.word').nth(1).locator('.ch');
    const release = await drag(
      page,
      await middle(letters.first()),
      await middle(letters.last()),
      hasTouch,
    );
    await release();
    await paper(page).focus();
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => [bench.locked, bench.tears])).toEqual([2, []]);
    await expect(page.locator('.mark')).toHaveText('Do not tear');
  });
});

test('never scrolls sideways', async ({ page }) => {
  for (const query of ['letter=scrap', 'letter=boat', 'letter=wax', 'letter=king&mail=1']) {
    await open(page, query);
    await expect(page.locator('.sheet, .envelope').first()).toBeVisible();
    expect(await sidewaysScroll(page), query).toBeLessThanOrEqual(0);
  }
});
