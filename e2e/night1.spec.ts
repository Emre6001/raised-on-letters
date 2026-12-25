import { expect, test } from '@playwright/test';
import {
  byHand,
  byKeys,
  climbsOut,
  eat,
  GOOD,
  heard,
  hint,
  letter,
  message,
  next,
  open,
  pocket,
  scrap,
  TRAP,
  toTheEnd,
  upToPractice,
  withQuarrel,
} from './hands';
import { sidewaysScroll, tearByDragging } from './helpers';

test('good pieces finish the night by hand', async ({ page, hasTouch }) => {
  test.slow();
  const errors = await open(page);
  await scrap(page, hasTouch);
  await toTheEnd(page, byHand(page, hasTouch));

  const ending = page.locator('.ending');
  await expect(ending.locator('b')).toHaveText('tokens');
  await expect(ending).not.toContainText('*');
  const [last, now] = ((await ending.textContent()) ?? '').match(/\d+\.\d/g)?.map(Number) ?? [];
  expect(last).toBeGreaterThan(0);
  expect(((await ending.textContent()) ?? '').includes('hardly fit')).toBe(
    (now as number) > (last as number),
  );
  await page.getByRole('button', { name: 'Close the counter' }).click();
  await expect(page.getByRole('heading', { name: 'Raised on Letters' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('only the keyboard finishes the night', async ({ page }) => {
  test.slow();
  const errors = await open(page);
  const hands = byKeys(page);
  await page.locator('.words').focus();
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Enter');
  await toTheEnd(page, hands);
  await expect(page.locator('.ending')).toContainText('tokens');
  expect(errors).toEqual([]);
});

test('long words pass practice but fail the wax letter, then can be put right', async ({
  page,
  hasTouch,
}) => {
  test.slow();
  await open(page);
  await scrap(page, hasTouch);
  const hands = byHand(page, hasTouch);
  await upToPractice(page, hands);
  for (const piece of TRAP) await hands.tear(piece);
  await hands.eat();
  await climbsOut(page);
  await next(page, hands, 'The beekeeper');
  await hands.eat();

  // Back at the practice letter, the numbers count for the sealed one
  const retry = page.getByRole('button', { name: 'Try the sealed letter' });
  await expect(message(page)).toContainText('count for the sealed letter');
  await expect(letter(page, 'The boatkeeper')).toBeAttached();
  await expect(page.locator('.night .count')).toContainText('67 bites, dawn comes after 60');
  await expect(pocket(page, 'boatkeeper')).toHaveAccessibleName(/no use there/);
  await expect(pocket(page, 'ing')).toHaveAccessibleName(/saves 4/);
  await retry.click();
  await expect(message(page)).toContainText('asleep');
  await hands.drop('boatkeeper');
  await hands.tear('keep');
  await hands.drop('houseboat');
  await hands.tear('boat');
  await heard(page).toContain('awake again');
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);

  // It read the practice letter before, so it goes straight to the sealed one, without an envelope
  await retry.click();
  await expect(message(page)).toContainText('The same letter again');
  await expect(page.locator('.envelope')).toHaveCount(0);
  await expect(eat(page)).toBeEnabled();
  await hands.eat();
  await heard(page).toContain('This time it read the sealed letter');
});

test('a poor piece shows how it can be put back', async ({ page, hasTouch }) => {
  await open(page);
  await scrap(page, hasTouch);
  const hands = byHand(page, hasTouch);
  await next(page, hands, 'The king is singing');
  const cross = page.locator('.pocket .cross');
  const asking = page.locator('.pocket.asking');

  // Full and still too slow: the piece keeps asking until it has been put back once
  await hands.tear('king');
  await expect(message(page)).toHaveText('"king" was only there once. Press × to put it back.');
  await expect(cross).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(asking).toHaveCount(1);
  await cross.click();
  await expect(pocket(page, 'king')).toHaveCount(0);
  await expect(page.locator('.hole')).toHaveCount(0);
  await expect(message(page)).toHaveText('"king" is back in the letter. Tear off another piece.');

  // From now on it is known, and pressing the gap does the same
  await hands.tear('king');
  await expect(cross).toBeVisible();
  await expect(asking).toHaveCount(0);
  await page.locator('.hole').click();
  await expect(pocket(page, 'king')).toHaveCount(0);

  // A piece that is good enough is not talked about
  await hands.tear('ing');
  await expect(message(page)).toHaveText('"ing" came loose in 6 places.');
  await hands.eat();

  // This letter has no "ing" to go back to
  await next(page, hands, 'The boatkeeper');
  await hands.drop('ing');
  await expect(message(page)).toHaveText('It forgot "ing". Tear off another piece.');
  for (const piece of GOOD) await hands.tear(piece);
  await hands.eat();
  await next(page, hands, 'The beekeeper');
  await expect(page.locator('.pocket.full')).toHaveCount(3);
  await expect(cross).toHaveCount(0);
});

test('hints alone lead to a pass', async ({ page, hasTouch }) => {
  test.slow();
  await open(page);
  await scrap(page, hasTouch);
  const hands = byHand(page, hasTouch);
  for (const text of ['The king is singing', 'The boatkeeper']) {
    await next(page, hands, text);
    for (let i = 0; i < 12; i++) {
      for (let press = 0; press < 3; press++) await hint(page).click();
      const said = (await message(page).textContent()) ?? '';
      if (said.includes('look good')) break;
      const [, drop] = /Put back "(.+?)"/.exec(said) ?? [];
      const [, tear] = /tear(?:ing)? "(.+?)"/.exec(said) ?? [];
      expect(tear, said).toBeTruthy();
      if (drop) await hands.drop(drop);
      await hands.tear(tear as string);
    }
    await hands.eat();
    if (text === 'The boatkeeper') await climbsOut(page);
  }
  await next(page, hands, 'The beekeeper');
  await hands.eat();
  await heard(page).toContain('tokens');
});

test('the next envelope comes while the last message can still be read', async ({
  page,
  hasTouch,
}) => {
  await open(page);
  await scrap(page, hasTouch);
  const hands = byHand(page, hasTouch);
  await next(page, hands, 'The king is singing');
  await hands.tear('ing');
  await hands.eat();
  await expect(page.locator('.envelope')).toBeVisible();
  await expect(message(page)).toContainText('one small piece was in many words');
  // Coming back later there is no last message, so the envelope explains itself
  await page.reload();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(message(page)).toContainText('Another lost letter');
});

test('both buttons stay side by side at every width, also with the longest words', async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, 'It sets its own widths');
  test.slow();
  await open(page);
  await scrap(page, hasTouch);
  const hands = byHand(page, hasTouch);
  await upToPractice(page, hands);
  for (const piece of TRAP) await hands.tear(piece);
  const sideBySide = async (name: string) => {
    for (const width of [375, 600, 820, 900, 1000, 1120, 1280]) {
      await page.setViewportSize({ width, height: 720 });
      const main = await page.getByRole('button', { name }).boundingBox();
      const other = await hint(page).boundingBox();
      expect(Math.abs((main?.y ?? 0) - (other?.y ?? 99)), `${name} at ${width}`).toBeLessThan(3);
      expect(await sidewaysScroll(page), `${name} at ${width}`).toBeLessThanOrEqual(0);
    }
  };
  await sideBySide('Let it eat');
  await hands.eat();
  await next(page, hands, 'The beekeeper');
  await hands.eat();
  await expect(page.getByRole('button', { name: 'Try the sealed letter' })).toBeVisible();
  await sideBySide('Try the sealed letter');
});

test('pressing twice, or tearing while it eats, changes nothing', async ({ page, hasTouch }) => {
  const errors = await open(page);
  await scrap(page, hasTouch);
  const hands = byHand(page, hasTouch);
  await next(page, hands, 'The king is singing');
  await hands.tear('ing');
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Let it eat'),
    );
    button?.click();
    button?.click();
  });
  // The paper can be gone before the hand gets there, and then there is nothing to wait for
  page.setDefaultTimeout(2_000);
  await tearByDragging(page, 'king', hasTouch).catch(() => {});
  page.setDefaultTimeout(0);
  await next(page, hands, 'The boatkeeper');
  await expect(pocket(page, 'ing')).toHaveCount(1);
  await expect(page.getByRole('button', { name: /^Put back/ })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('letters with full pockets fit a small screen', async ({ page, hasTouch }) => {
  test.slow();
  await page.setViewportSize(hasTouch ? { width: 375, height: 667 } : { width: 1000, height: 510 });
  await open(page);
  await scrap(page, hasTouch);
  const hands = byHand(page, hasTouch);
  const fits = async () => {
    expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
    await expect(eat(page)).toBeInViewport({ ratio: 1 });
    await expect(message(page)).toBeInViewport({ ratio: 1 });
  };
  await upToPractice(page, hands);
  for (const piece of GOOD) await hands.tear(piece);
  await fits();
  await hands.eat();
  await next(page, hands, 'The beekeeper');
  await expect(page.locator('.bag')).toBeHidden();
  await fits();
  // Nothing may push the desk out of place, not even the bag that slid away
  const pushed = await page.evaluate(() => {
    const game = document.querySelector('.game') as HTMLElement;
    game.scrollTop = 200;
    return game.scrollTop;
  });
  expect(pushed).toBe(0);
});

test('nothing about the next letter shows while its envelope is closed', async ({
  page,
  hasTouch,
}) => {
  await open(page);
  await scrap(page, hasTouch);
  await expect(page.locator('.bar')).toBeHidden();
  await expect(eat(page)).toHaveCount(0);
});

test('a quick player can tear the very first scrap at once', async ({ page, hasTouch }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await withQuarrel(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.locator('.ch').first().waitFor();
  await tearByDragging(page, 'house', hasTouch);
  await expect(page.locator('.envelope')).toBeVisible({ timeout: 4000 });
});
