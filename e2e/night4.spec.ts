import { expect, type Page, test } from '@playwright/test';
import content from '../content/night4.json' with { type: 'json' };
import type { Tray } from '../src/rules/mail';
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
