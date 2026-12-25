import { expect, type Page, test } from '@playwright/test';
import content from '../content/night4.json' with { type: 'json' };
import type { Tray } from '../src/rules/mail';
import { night4 } from '../src/rules/night4';
import { mails } from '../tests/helpers/mails';
import {
  AFTER_NIGHT_3,
  atCustoms,
  atMarket,
  change,
  dragBetween,
  message,
  press,
  saved,
} from './hands';
import { sidewaysScroll } from './helpers';

const six = content.six.map((id) => {
  const mail = mails.find((m) => m.id === id);
  if (!mail) throw new Error(`No email ${id}`);
  return mail;
});
const rules = night4(mails);
const NAMES: Record<Tray, RegExp> = { deliver: /^Deliver/, junk: /^Junk/, danger: /^Danger/ };
const card = (page: Page) => page.locator('.mail:not(.ghost)');
const tray = (page: Page, t: Tray) => page.getByRole('button', { name: NAMES[t] });
const ready = (page: Page) => expect(page.locator('.night4')).toHaveAttribute('data-busy', 'no');
/** Puts emails into trays by tapping, from the one that lies there now. */
async function put(page: Page, trays: readonly Tray[]) {
  for (const t of trays) {
    await card(page).click();
    await tray(page, t).click();
    await ready(page);
  }
}
/** The emails do not arrive, until `back` is called. */
async function lose(page: Page) {
  let lost = true;
  await page.route('**/mails.json*', (r) =>
    lost && r.request().resourceType() === 'fetch' ? r.abort() : r.continue(),
  );
  return () => {
    lost = false;
  };
}

test('the emails come one after another, and each can be read as plain text', async ({ page }) => {
  test.setTimeout(45_000);
  await atMarket(page);
  await change(page, AFTER_NIGHT_3);
  await page.reload();
  await expect(page.getByText('Night 3 is over. The customs office has mail too.')).toBeVisible();
  await press(page, 'Go to the customs office');
  await expect(message(page)).toHaveText(
    'These six emails are real, but the people, companies and links in them are not.',
  );
  await ready(page);
  await expect(message(page)).toHaveText('Put each email into a tray.', { timeout: 12_000 });
  for (const mail of six) {
    await expect(card(page)).toHaveCount(1);
    await expect(card(page)).toContainText(mail.subject);
    await expect(card(page)).toContainText(mail.from);
    await press(page, 'Read it all');
    const whole = page.getByRole('dialog', { name: mail.subject });
    await expect(whole).toContainText(mail.text.split('\n').at(-1) as string);
    await expect(whole.getByRole('link')).toHaveCount(0);
    await expect(whole.getByRole('button')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await put(page, [mail.tray]);
  }
  await expect(card(page)).toHaveCount(0);
  await expect(message(page)).toHaveText('That was the last one, so press Done when you are sure.');
});

test('an email is put away by drag, by tap and by keyboard', async ({ page, hasTouch }) => {
  const errors = await atCustoms(page);
  await dragBetween(page, card(page), tray(page, 'danger'), hasTouch);
  await expect(card(page)).toContainText(six[1]?.subject ?? '');
  await ready(page);
  await put(page, ['junk']);
  await expect(card(page)).toContainText(six[2]?.subject ?? '');
  await card(page).press('Enter');
  await tray(page, 'deliver').press('Enter');
  await ready(page);
  await expect(card(page)).toContainText(six[3]?.subject ?? '');
  await expect(card(page)).toBeFocused();
  // Let go of beside the trays it stays where it was
  await dragBetween(page, card(page), message(page), hasTouch);
  await expect(card(page)).toContainText(six[3]?.subject ?? '');
  await expect(tray(page, 'danger')).toContainText('1');
  expect(errors).toEqual([]);
});

test('the last email can be taken back, also after the sixth', async ({ page }) => {
  test.setTimeout(45_000);
  await atCustoms(page);
  await expect(page.getByRole('button', { name: 'Take it back' })).toBeDisabled();
  await put(page, ['junk', 'junk']);
  await press(page, 'Take it back');
  await ready(page);
  await expect(card(page)).toContainText(six[1]?.subject ?? '');
  await put(page, ['danger', 'junk', 'junk', 'junk', 'junk']);
  await expect(page.getByRole('button', { name: 'Done' })).toBeVisible();
  await press(page, 'Take it back');
  await ready(page);
  await expect(card(page)).toContainText(six[5]?.subject ?? '');
  await expect(page.getByRole('button', { name: 'Done' })).toHaveCount(0);
  await put(page, ['deliver']);
  await press(page, 'Done');
  await expect.poll(async () => (await saved(page)).letter).toBe(1);
});

test('the three hints help with every email', async ({ page }) => {
  await atCustoms(page);
  for (const line of [
    'Ask who wrote it, and what they want from you.',
    'Look closely at the address of the sender.',
    'A scam often wants you to hurry.',
  ]) {
    await press(page, 'Hint');
    await expect(message(page)).toHaveText(line);
  }
});

test('closing the page begins the six again', async ({ page }) => {
  await atCustoms(page);
  await put(page, ['junk', 'junk']);
  await page.reload();
  await press(page, 'Go to the customs office');
  await ready(page);
  await expect(card(page)).toContainText(six[0]?.subject ?? '');
});

test('the first page of the game does not load the emails', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'fetch' && r.url().includes('mails')) asked.push(r.url());
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  expect(asked).toEqual([]);
  await atCustoms(page);
  expect(asked).toHaveLength(1);
});

test('without the emails the player can try again, or go back and play another night', async ({
  page,
}) => {
  await atMarket(page);
  await change(page, AFTER_NIGHT_3);
  const back = await lose(page);
  await page.reload();
  await press(page, 'Go to the customs office');
  await expect(page.getByText('The emails did not arrive.')).toBeVisible();
  await press(page, 'Back');
  await expect(page.getByText('Night 3 is over.')).toBeVisible();
  await press(page, 'Go to the customs office');
  back();
  await press(page, 'Try again');
  await ready(page);
  await expect(card(page)).toHaveCount(1);
});

test('without the emails a night that has begun keeps its step', async ({ page }) => {
  await atMarket(page);
  await change(page, { ...AFTER_NIGHT_3, letter: 1 });
  await lose(page);
  await page.reload();
  await press(page, 'Continue');
  await press(page, 'Back');
  await expect(page.getByText('Night 3 is over.')).toBeVisible();
  expect(await saved(page)).toMatchObject({ night: 4, reached: 4, letter: 1 });
  await press(page, 'Play a night again');
  await press(page, 'Night 2');
  await expect(page.locator('.night2[data-busy="no"]')).toBeAttached({ timeout: 10_000 });
});

test('the six emails fit a small screen', async ({ page, hasTouch }) => {
  await page.setViewportSize(hasTouch ? { width: 375, height: 667 } : { width: 1000, height: 560 });
  await atCustoms(page);
  for (const mail of six) {
    await expect(card(page)).toContainText(mail.subject);
    expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
    await expect(card(page)).toBeInViewport({ ratio: 1 });
    for (const t of ['deliver', 'junk', 'danger'] as const)
      await expect(tray(page, t)).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Hint' })).toBeInViewport({ ratio: 1 });
    await put(page, ['junk']);
  }
});

const sack = (page: Page, id: string) =>
  page.getByRole('button', {
    name: new RegExp(`^${content.sacks.find((s) => s.id === id)?.name}`),
  });
const letEat = (page: Page) => page.getByRole('button', { name: 'Let it eat' });
const results = (page: Page) => page.locator('.stamped');
async function teach(page: Page, sacks: readonly string[]) {
  for (const id of sacks) await sack(page, id).click();
  await letEat(page).click();
}
/** What the rules say about these sacks. */
const learned = (sacks: string[]) =>
  rules.act(rules.start('teach'), { type: 'teach', sacks }).state;
const right = (trays: readonly (string | null)[]) => trays.map((t, i) => t === six[i]?.tray);
const count = (marks: boolean[]) => marks.filter(Boolean).length;
const LABEL = content.labels.trays;

test('it needs exactly three sacks, and a fourth takes the place of the oldest', async ({
  page,
}) => {
  await atCustoms(page, 1);
  await expect(message(page)).toHaveText(
    'Give it three sacks to learn from, and it sorts the same six.',
  );
  await expect(letEat(page)).toBeDisabled();
  for (const id of ['accounts', 'work', 'orders']) await sack(page, id).click();
  await expect(letEat(page)).toBeEnabled();
  await sack(page, 'adverts').click();
  await expect(sack(page, 'accounts')).toHaveAttribute('aria-pressed', 'false');
  await expect(letEat(page)).toBeEnabled();
  await sack(page, 'adverts').click();
  await expect(letEat(page)).toBeDisabled();
});

test('a tray it has never seen is never chosen, and the sacks come back', async ({ page }) => {
  const errors = await atCustoms(page, 1);
  await teach(page, ['accounts', 'work', 'orders']);
  await expect(message(page)).toHaveText('It has never seen an advert, so it cannot know it.', {
    timeout: 12_000,
  });
  await ready(page);
  await expect(results(page).filter({ hasText: LABEL.junk })).toHaveCount(0);
  expect(await results(page).filter({ hasText: 'right' }).count()).toBeLessThanOrEqual(4);
  await expect(page.getByRole('button', { name: 'Next' })).toHaveCount(0);
  await expect(sack(page, 'accounts')).toHaveAttribute('aria-pressed', 'true');
  // One swap is enough
  await sack(page, 'work').click();
  await sack(page, 'adverts').click();
  await letEat(page).click();
  await expect(page.getByRole('button', { name: 'Next' })).toBeVisible({ timeout: 12_000 });
  expect(errors).toEqual([]);
});

test('both scores are what the player and the rules did', async ({ page }) => {
  test.setTimeout(60_000);
  await atCustoms(page);
  const yours: Tray[] = ['danger', 'junk', 'danger', 'junk', 'deliver', 'deliver'];
  await put(page, yours);
  await press(page, 'Done');
  await ready(page);
  const sacks = ['accounts', 'adverts', 'orders'];
  await teach(page, sacks);
  const its = learned(sacks).its.map((it) => it.tray);
  await expect(message(page)).toHaveText(
    `You got ${count(right(yours))} of 6 right, and it got ${count(right(its))}.`,
    { timeout: 12_000 },
  );
  await expect(results(page)).toHaveCount(6);
  const words = (tray: string | null, ok: boolean) =>
    `${LABEL[tray as Tray]}, ${ok ? 'right' : 'wrong'}`;
  for (const [i, tray] of its.entries()) {
    const line = results(page).nth(i);
    await expect(line.locator('.yours')).toHaveText(
      `You: ${words(yours[i] as Tray, right(yours)[i] as boolean)}`,
    );
    await expect(line.locator('.its')).toHaveText(`It: ${words(tray, right(its)[i] as boolean)}`);
  }
  await expect(message(page)).toHaveText('Press an email to see which words decided.', {
    timeout: 12_000,
  });
  await press(page, 'Next');
  await expect.poll(async () => (await saved(page)).letter).toBe(2);
});

test('the words that decided are marked in the email', async ({ page }) => {
  test.setTimeout(45_000);
  await atCustoms(page, 1);
  const sacks = ['accounts', 'adverts', 'orders'];
  await teach(page, sacks);
  const { its } = learned(sacks);
  // Nobody knows what the player chose before the page was closed
  await expect(message(page)).toHaveText(
    `It got ${count(right(its.map((it) => it.tray)))} of 6 right.`,
    { timeout: 12_000 },
  );
  await expect(page.locator('.yours')).toHaveCount(0);
  for (const [i, mail] of six.entries()) {
    const line = results(page).nth(i);
    await line.focus();
    await line.press('Enter');
    const whole = page.getByRole('dialog', { name: mail.subject });
    await expect(whole).toContainText(
      `It chose ${LABEL[its[i]?.tray as Tray]} because of these words.`,
    );
    const marks = await whole.locator('mark').allTextContents();
    expect(marks.length).toBeGreaterThan(0);
    expect(marks.length).toBeLessThanOrEqual(6);
    const strongest = its[i]?.reasons.slice(0, 6).map((r) => r.word) ?? [];
    expect(marks.map((m) => m.toLowerCase()).sort()).toEqual(strongest.sort());
    await expect(whole.locator('mark').first()).toHaveCSS('text-decoration-line', 'underline');
    await page.keyboard.press('Escape');
    await expect(line).toBeFocused();
  }
});

test('the hints name three sacks that work', async ({ page }) => {
  await atCustoms(page, 1);
  await press(page, 'Hint');
  await expect(message(page)).toHaveText('Look at the trays on the sacks.');
  await press(page, 'Hint');
  await expect(message(page)).toHaveText('It needs mail for every tray.');
  await press(page, 'Hint');
  await expect(message(page)).toHaveText('Try these three sacks.');
  await expect(page.locator('.sack.wiggle')).toHaveCount(3);
  for (const helps of await page.locator('.sack.wiggle').all()) await helps.click();
  await letEat(page).click();
  await expect(page.getByRole('button', { name: 'Next' })).toBeVisible({ timeout: 12_000 });
});

test('the sacks and the results fit a small screen', async ({ page, hasTouch }) => {
  await page.setViewportSize(hasTouch ? { width: 375, height: 667 } : { width: 1000, height: 560 });
  test.setTimeout(60_000);
  await atCustoms(page);
  await put(page, ['danger', 'junk', 'danger', 'junk', 'deliver', 'deliver']);
  await press(page, 'Done');
  await ready(page);
  const fits = async (button: string) => {
    expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
    await expect(page.getByRole('button', { name: button })).toBeInViewport({ ratio: 1 });
    for (const line of await results(page).all()) await expect(line).toBeInViewport({ ratio: 1 });
  };
  await fits('Let it eat');
  await teach(page, ['accounts', 'adverts', 'orders']);
  await page.getByRole('button', { name: 'Next' }).waitFor({ timeout: 12_000 });
  await fits('Next');
});
