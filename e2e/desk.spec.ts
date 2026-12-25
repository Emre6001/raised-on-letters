import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import content from '../content/desk.json' with { type: 'json' };
import data from '../data/mails.json' with { type: 'json' };
import { modelFile, readOwn, strictness } from '../src/rules/desk';
import type { Mail } from '../src/rules/mail';
import {
  AFTER_NIGHT_4,
  atDesk,
  message,
  playTurkey,
  press,
  saved,
  startFrom,
  tearOff,
} from './hands';
import { sidewaysScroll } from './helpers';

const mails = data.mails as Mail[];
/** A sentence that waits until the one before it was read. */
const LONG = { timeout: 15_000 };
const drawers = (page: Page) => page.locator('.drawer');

test('the page between nights names what is waiting, and every night can be played again', async ({
  page,
}) => {
  await startFrom(page, { ...AFTER_NIGHT_4, desk: ['strict'] });
  await expect(page.locator('.title')).toContainText(
    'Still waiting at the customs desk: “Mail from Turkey” and “Your own message”.',
  );
  await press(page, 'Play a night again');
  for (const n of [1, 2, 3, 4])
    await expect(page.getByRole('button', { name: `Night ${n}` })).toBeVisible();
  await press(page, 'Back');
  await expect(page.getByRole('button', { name: 'Go to the customs desk' })).toBeVisible();
});

test('with everything opened it asks for nothing more', async ({ page }) => {
  await startFrom(page, { ...AFTER_NIGHT_4, desk: ['own', 'turkey', 'strict'] });
  await expect(page.locator('.title')).toContainText('you have seen the whole customs desk');
  await expect(page.locator('.title')).not.toContainText('waiting');
  await expect(page.getByRole('button', { name: 'Go to the customs desk' })).toBeVisible();
});

test('the desk has three drawers, and an opened one has a postmark', async ({ page }) => {
  const errors = await atDesk(page, ['strict']);
  await expect(drawers(page)).toHaveCount(3);
  for (const name of ['Mail from Turkey', 'How strict should it be? (opened)', 'Your own message'])
    await expect(page.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.drawer .postmark')).toHaveCount(1);
  await expect(page.locator('.message')).toHaveText('Open them in any order.');
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

for (const way of ['Escape', 'the button', 'a reload'])
  test(`${way} leads from the desk to the page between nights`, async ({ page }) => {
    await atDesk(page, ['own']);
    const before = await saved(page);
    if (way === 'Escape') await page.keyboard.press('Escape');
    else if (way === 'a reload') await page.reload();
    else await press(page, 'Leave the desk');
    await expect(page.getByRole('button', { name: 'Go to the customs desk' })).toBeVisible();
    expect(await saved(page)).toEqual(before);
    await press(page, 'Go to the customs desk');
    await expect(drawers(page)).toHaveCount(3);
  });

const drawer = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^${name}`) });
const verdicts = (page: Page) => page.locator('.turkish .its');
const oldLetter = (page: Page) => page.getByRole('dialog', { name: 'The old letter' });

test.describe('Mail from Turkey', () => {
  test.setTimeout(75_000);

  test('from three strange letters to five words of the old letter', async ({ page, hasTouch }) => {
    const errors = await atDesk(page);
    await drawer(page, 'Mail from Turkey').click();
    await expect(verdicts(page)).toHaveText(['It shrugs', 'It: Deliver', 'It shrugs'], LONG);
    await expect(page.locator('.turkish [lang="tr"]')).toHaveCount(3);
    await expect(message(page)).toHaveText(/in Turkish that means ten/, LONG);
    await expect(message(page)).toHaveText('Give it Turkish letters to learn from.', LONG);
    await press(page, 'Give it 24 letters');
    await expect(verdicts(page)).toHaveText(['It: Junk', 'It: Deliver', 'It shrugs'], LONG);
    await expect(message(page)).toHaveText(/^It knows hastanede and pazardan/, LONG);
    await press(page, 'See the endings');

    // A piece that is not the whole ending costs nothing
    await tearOff(page, 'hastaneden', 'en', hasTouch);
    await expect(message(page)).toHaveText('That is not the whole ending.');
    await expect(page.locator('.forms .hole')).toHaveCount(0);
    await press(page, 'Hint');
    await expect(message(page)).toHaveText('Mark everything after hastane.');
    await tearOff(page, 'hastanede', 'de', hasTouch);
    await expect(page.locator('.forms .hole')).toHaveText('de');
    await tearOff(page, 'hastaneden', 'den', hasTouch);
    await expect(message(page)).toHaveText(/^Now they are one word \(stemming\)/);
    await expect(verdicts(page)).toHaveText(['It: Deliver'], LONG);
    await expect(message(page)).toHaveText(
      '166 different words became 154, and it can sort the last letter too.',
    );
    expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
    await press(page, 'See the slips');

    await expect(message(page)).toHaveText('Which English word is the ending -en?', LONG);
    await press(page, 'in');
    await expect(message(page)).toHaveText('The pencil says something else.');
    await expect(page.locator('.says-so').first()).toHaveText('“In sister washes in lamp.”');
    expect(await saved(page)).toMatchObject({ desk: [], found: ['ombeen'] });
    await press(page, 'the');
    await expect(page.locator('.says-so').first()).toHaveText('“The sister washes the lamp.”');
    await expect(message(page)).toHaveText(/^Only the fits both slips/);
    const after = await saved(page);
    expect(after.desk).toEqual(['turkey']);
    expect([...after.found].sort()).toEqual(['lampen', 'nikten', 'ombeen', 'sisteren', 'vindoven']);
    await expect(oldLetter(page)).toContainText('The night old, the sea hosk.', LONG);
    await expect(oldLetter(page).locator('.found')).toHaveCount(5);
    await expect(oldLetter(page).locator('.open')).toHaveCount(0);
    await press(page, 'Close');
    await expect(page.getByRole('button', { name: 'Old letter: 5 of 12 words' })).toBeVisible();
    await press(page, 'Back to the desk');
    await expect(drawer(page, 'Mail from Turkey').locator('.postmark')).toBeVisible();
    // The save has to make sense on the next visit too
    await page.reload();
    await expect(page.locator('.title')).toContainText('“How strict should it be?”');
    expect(await saved(page)).toEqual(after);
    expect(errors).toEqual([]);
  });

  test('with the keyboard only', async ({ page, isMobile }) => {
    test.skip(isMobile, 'a phone has no keyboard');
    test.setTimeout(75_000);
    await atDesk(page);
    const tabTo = async (what: Locator) => {
      await expect(what).toBeVisible(LONG);
      for (let i = 0; i < 24; i++) {
        if (await what.evaluate((e) => e === document.activeElement)) return;
        await page.keyboard.press('Tab');
      }
      throw new Error('Cannot be reached with Tab');
    };
    const enter = async (what: Locator) => {
      await tabTo(what);
      await page.keyboard.press('Enter');
    };
    const named = (name: string) => page.getByRole('button', { name, exact: true });
    await enter(named('Mail from Turkey'));
    await enter(named('Give it 24 letters'));
    await enter(named('See the endings'));
    for (const [i, ending] of ['de', 'den'].entries()) {
      await tabTo(page.locator('.forms .words').nth(i));
      for (let k = 0; k < 'hastane'.length; k++) await page.keyboard.press('ArrowRight');
      for (let k = 1; k < ending.length; k++) await page.keyboard.press('Shift+ArrowRight');
      await page.keyboard.press('Enter');
    }
    await enter(named('See the slips'));
    await enter(named('the'));
    await expect(oldLetter(page)).toBeVisible(LONG);
    await page.keyboard.press('Escape');
    // Escape closed the letter, not the desk
    await enter(named('Back to the desk'));
    await expect(named('Mail from Turkey (opened)')).toBeFocused();
  });

  test('played again, nothing counts twice', async ({ page, hasTouch }) => {
    const found = ['ombeen', 'nikten', 'lampen', 'vindoven', 'sisteren'];
    await startFrom(page, { ...AFTER_NIGHT_4, desk: ['turkey'], found });
    await press(page, 'Go to the customs desk');
    await playTurkey(page, hasTouch);
    await expect(oldLetter(page)).toBeVisible(LONG);
    expect(await saved(page)).toMatchObject({ desk: ['turkey'], found });
  });

  test('it can be left in the middle, and no late sentence follows', async ({ page }) => {
    await atDesk(page);
    await drawer(page, 'Mail from Turkey').click();
    await expect(page.getByRole('button', { name: 'Give it 24 letters' })).toBeVisible(LONG);
    await page.keyboard.press('Escape');
    await expect(drawer(page, 'Mail from Turkey')).toBeVisible();
    await page.waitForTimeout(4500);
    await expect(message(page)).toHaveText('Open them in any order.');
    await drawer(page, 'Mail from Turkey').click();
    await expect(verdicts(page)).toHaveCount(3, LONG);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Go to the customs desk' })).toBeVisible();
    expect(await saved(page)).toMatchObject({ desk: [], found: ['ombeen'] });
  });
});

test('the dial moves both mistakes, by mouse and by keys, and no setting is perfect', async ({
  page,
}) => {
  const errors = await atDesk(page);
  await drawer(page, 'How strict').click();
  const dial = page.getByRole('slider', { name: 'How strict' });
  const [burned, through] = [page.locator('.real p'), page.locator('.scams p')];
  const at = strictness(mails);
  const shows = async (notch: number) => {
    const { real, scams } = at(content.strict.limits[notch] ?? 0);
    const lost = real.filter(Boolean).length;
    await expect(burned).toHaveText(`Harmless emails burned: ${lost} of ${real.length}`);
    await expect(through).toHaveText(
      `Scams let through: ${scams.filter((b) => !b).length} of ${scams.length}`,
    );
    await expect(page.locator('.real .burning')).toHaveCount(lost);
  };
  await expect(message(page)).toHaveText('Turn the dial and watch both sides.');
  await expect(page.getByRole('button', { name: 'Keep it like this' })).toBeDisabled();
  await shows(0);
  await dial.focus();
  await page.keyboard.press('ArrowRight');
  await shows(1);
  await page.keyboard.press('End');
  await shows(10);
  await expect(through).toContainText('through: 0 of');
  const box = await dial.boundingBox();
  await dial.click({ position: { x: (box?.width ?? 0) / 2, y: (box?.height ?? 0) / 2 } });
  await shows(5);
  await expect(dial).toHaveAttribute('aria-valuetext', '5 of 10');
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  expect((await saved(page)).desk).toEqual([]);
  await press(page, 'Keep it like this');
  const { real, scams } = at(content.strict.limits[5] ?? 0);
  await expect(page.locator('.outcome p')).toHaveText([
    `Harmless emails lost: ${real.filter(Boolean).length} (false positives). Scams that arrive: ${scams.filter((b) => !b).length} (false negatives).`,
    'No setting is perfect, so somebody has to decide which mistake is worse.',
  ]);
  expect((await saved(page)).desk).toEqual(['strict']);
  await press(page, 'Back to the desk');
  await expect(drawer(page, 'How strict').locator('.postmark')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a drawer does not jump away from a mouse on its edge', async ({ page }) => {
  await atDesk(page);
  await page.mouse.move(2, 2);
  const third = drawer(page, 'Your own message');
  const box = await third.boundingBox();
  await page.mouse.move((box?.x ?? 0) + 60, (box?.y ?? 0) + 1.5);
  const moves = await third.evaluate(async (e) => {
    const seen = new Set<number>();
    for (let i = 0; i < 40; i++) {
      await new Promise(requestAnimationFrame);
      seen.add(e.getBoundingClientRect().top);
    }
    return seen.size;
  });
  expect(moves).toBe(1);
  await third.click();
  await expect(page.locator('.own')).toBeVisible();
});

test.describe('Your own message', () => {
  const SCAM =
    'Dear customer, your account is suspended. Click the link and verify your password today.';
  const field = (page: Page) => page.getByRole('textbox', { name: 'Your message' });
  const result = (page: Page) => page.locator('.own .its');
  const openIt = async (page: Page) => {
    const errors = await atDesk(page);
    await drawer(page, 'Your own message').click();
    await expect(field(page)).toBeVisible();
    return errors;
  };
  const sortIt = async (page: Page, text: string) => {
    await field(page).fill(text);
    await press(page, 'Let it sort');
  };

  test('a scam gets its tray and inked words, and nothing leaves the page', async ({ page }) => {
    const errors = await openIt(page);
    await expect(message(page)).toHaveText('Paste a message, and it sorts it.');
    await expect(page.getByText('The text stays on your device.')).toBeVisible();
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    await sortIt(page, SCAM);
    const { tray, reasons } = readOwn(mails, SCAM);
    expect(tray).toBe('danger');
    await expect(result(page)).toHaveText('It: Danger', LONG);
    const inked = (await page.locator('.own .email mark').allTextContents()).map((w) =>
      w.toLowerCase(),
    );
    expect(inked.sort()).toEqual(
      reasons
        .slice(0, 6)
        .map((r) => r.word)
        .sort(),
    );
    await expect(page.locator('.own')).toContainText(
      'counts words (bag of words) and is often wrong, so do not rely on it.',
    );
    await expect(message(page)).toHaveText('It chose Danger because of these words.');
    // The browser itself may fetch the icon of the page
    expect(requests.filter((url) => !/^blob:|\/icon\.svg$/.test(url))).toEqual([]);
    const kept = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
    expect(kept).not.toContain('suspended');
    expect((await saved(page)).desk).toEqual(['own']);
    expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);

    const download = page.waitForEvent('download');
    await press(page, 'Download what it learned');
    const file = await download;
    expect(file.suggestedFilename()).toBe('mail-sorter.json');
    expect(JSON.parse(await readFile(await file.path(), 'utf-8'))).toEqual(
      JSON.parse(modelFile(mails)),
    );
    await press(page, 'Sort another one');
    await expect(field(page)).toHaveValue(SCAM);
  });

  test('HTML is only text', async ({ page }) => {
    const errors = await openIt(page);
    const html = '<img src=x onerror="document.title=1"><b>verify your account</b>';
    await sortIt(page, html);
    await expect(page.locator('.own .email')).toHaveText(html, LONG);
    await expect(page.locator('.own .email :is(img, b)')).toHaveCount(0);
    expect(await page.title()).not.toBe('1');
    expect(errors).toEqual([]);
  });

  test('nothing, only emoji and far too much text are all fine', async ({ page }) => {
    const errors = await openIt(page);
    for (const text of ['', '🎉🎉', 'zzqx']) {
      await sortIt(page, text);
      await expect(message(page)).toHaveText('It knows none of these words.');
      await expect(field(page)).toHaveValue(text);
    }
    expect((await saved(page)).desk).toEqual([]);
    await field(page).fill('account '.repeat(12_500));
    const took = await page.evaluate(() => {
      const start = performance.now();
      const sort = [...document.querySelectorAll('button')].find(
        (b) => b.textContent === 'Let it sort',
      );
      sort?.click();
      return performance.now() - start;
    });
    expect(took).toBeLessThan(1000);
    await expect(message(page)).toHaveText('It only reads the first 5,000 letters.', LONG);
    const read = await page.locator('.own .email p').textContent();
    expect(read).toHaveLength(5000);
    expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
});
