import { expect, type Page, test } from '@playwright/test';
import content from '../content/night4.json' with { type: 'json' };
import { type Copy, examine, split, type Tray, textOf } from '../src/rules/mail';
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
  tieTwins,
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
  test.slow();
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
  test.slow();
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
  await expect(page.getByText('The emails did not arrive.')).toBeVisible();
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
  test.slow();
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

const again = (page: Page) => page.getByRole('button', { name: 'Start the exam' });
const scoreLines = (page: Page) => page.locator('.scores strong');
const choice = (page: Page, n: number) => page.locator('.choice').nth(n);
const twinDialog = (page: Page) =>
  page.getByRole('dialog', { name: 'Twins: the same email in other words.' });
const twinOf = (pair: number) => {
  const p = rules.pairs[pair];
  return p?.choices.findIndex((c) => c.mail === p.exam.mail) ?? -1;
};
const high = examine(split(mails, false)).right;
const low = examine(split(mails, true)).right;
async function findBoth(page: Page) {
  for (const pair of [0, 1]) {
    await card(page).click();
    await choice(page, twinOf(pair)).click();
    await expect(twinDialog(page)).toBeVisible();
    await press(page, 'Close');
    if (!pair) await expect(card(page)).toContainText(textOf(rules.pairs[1]?.exam as Copy).subject);
  }
}
/** Up to the string, with both twins found. */
async function untilString(page: Page) {
  const errors = await atCustoms(page, 2);
  await again(page).click();
  await page.getByRole('button', { name: 'Look closer' }).click();
  await findBoth(page);
  await ready(page);
  return errors;
}

test('the first exam is almost perfect, and two fast presses take it once', async ({ page }) => {
  const errors = await atCustoms(page, 2);
  await expect(message(page)).toHaveText(
    'An AI wrote every email again in two other ways, so now there are 234.',
  );
  await again(page).evaluate((b: HTMLButtonElement) => {
    b.click();
    b.click();
  });
  await expect(message(page)).toHaveText(`${high} of 60 right, which is almost perfect.`);
  await expect(page.locator('.letter')).toHaveCount(60);
  await expect(page.locator('.letter.good-one')).toHaveCount(high);
  await expect(page.locator('.letter.bad-one')).toHaveCount(60 - high);
  await expect(scoreLines(page)).toHaveText([`${high} of 60`]);
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test('an exam email comes back from a stranger, and lies beside its twin', async ({
  page,
  hasTouch,
}) => {
  test.slow();
  await atCustoms(page, 2);
  await again(page).click();
  await press(page, 'Look closer');
  await expect(message(page)).toHaveText(
    'Too good? Find the practice email that says the same thing.',
  );
  await ready(page);
  const stranger = (twinOf(0) + 1) % 4;
  await dragBetween(page, card(page), choice(page, stranger), hasTouch);
  await expect(message(page)).toHaveText('These two are about different things.');
  await ready(page);
  await dragBetween(page, card(page), choice(page, twinOf(0)), hasTouch);
  await expect(twinDialog(page)).toBeVisible();
  // Safari scrolls to what has the focus, a moment after the page opens
  await expect(twinDialog(page).locator('.line')).toBeFocused();
  await expect(twinDialog(page).locator('.line')).toBeInViewport({ ratio: 1 });
  const [one, other] = [0, 1].map((n) => twinDialog(page).locator('.email').nth(n));
  const words = async (paper = one) =>
    (await paper?.locator('mark').allTextContents())?.map((w) => w.toLowerCase()).sort();
  expect((await words())?.length).toBeGreaterThan(2);
  expect(await words()).toEqual(await words(other));
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  await press(page, 'Close');
  await expect(card(page)).toContainText(textOf(rules.pairs[1]?.exam as Copy).subject);
});

for (const way of ['drag', 'tap', 'keyboard'])
  test(`the twins are tied together by ${way}, and the score falls`, async ({ page, hasTouch }) => {
    test.setTimeout(60_000);
    const errors = await untilString(page);
    await expect(again(page)).toHaveCount(0);
    const twins = rules.twins.filter(Boolean).length;
    await expect(message(page)).toHaveText(
      `${twins} of the 60 exam emails had a twin in practice.`,
    );
    await expect(page.locator('.letter.twin')).toHaveCount(twins);
    await expect(message(page)).toHaveText(
      'Tie the twins together, so that they stay on the same side.',
      { timeout: 12_000 },
    );
    const string = page.locator('.string:not(.ghost)');
    const pile = page.getByRole('button', { name: 'The 60 exam emails' });
    if (way === 'drag') await dragBetween(page, string, pile, hasTouch);
    else if (way === 'tap') {
      await string.click();
      await pile.click();
    } else {
      await string.press('Enter');
      await pile.press('Enter');
    }
    await again(page).click();
    await expect(message(page)).toHaveText(`Without twins it gets ${low} of 60 right.`);
    await expect(scoreLines(page)).toHaveText([`${high} of 60`, `${low} of 60`]);
    for (const line of await scoreLines(page).all()) await expect(line).toBeInViewport();
    await expect(page.locator('.letter.good-one')).toHaveCount(low);
    await expect(page.getByRole('button', { name: 'Next' })).toBeVisible();
    expect(errors).toEqual([]);
  });

test('closing the page begins the exam again', async ({ page }) => {
  await atCustoms(page, 2);
  await again(page).click();
  await press(page, 'Look closer');
  await page.reload();
  await press(page, 'Continue');
  await expect(again(page)).toBeVisible({ timeout: 10_000 });
  expect((await saved(page)).letter).toBe(2);
});

test('the hints find the twin', async ({ page }) => {
  await atCustoms(page, 2);
  await again(page).click();
  await press(page, 'Look closer');
  await ready(page);
  const twin = rules.pairs[0]?.choices[twinOf(0)] as Copy;
  for (const line of [
    'Look for the same story, not the same words.',
    `It is about “${textOf(twin).subject}”.`,
    'It is this one.',
  ]) {
    await press(page, 'Hint');
    await expect(message(page)).toHaveText(line);
  }
  await expect(page.locator('.choice.wiggle')).toHaveCount(1);
  await expect(choice(page, twinOf(0))).toHaveClass(/wiggle/);
});

test('the exam and the twins fit a small screen', async ({ page, hasTouch }) => {
  await page.setViewportSize(hasTouch ? { width: 375, height: 667 } : { width: 1000, height: 560 });
  await atCustoms(page, 2);
  const fits = async (button: string) => {
    expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
    await expect(page.getByRole('button', { name: button })).toBeInViewport({ ratio: 1 });
  };
  await fits('Start the exam');
  await again(page).click();
  await page.getByRole('button', { name: 'Look closer' }).waitFor();
  await fits('Look closer');
  await press(page, 'Look closer');
  await ready(page);
  await fits('Hint');
  await expect(card(page)).toBeInViewport({ ratio: 1 });
  for (const c of await page.locator('.choice').all()) await expect(c).toBeInViewport({ ratio: 1 });
});

test('the last page tells what happened, and the night can be played again', async ({ page }) => {
  test.setTimeout(75_000);
  const errors = await untilString(page);
  await tieTwins(page);
  await press(page, 'Next');
  const last = page.locator('.ending');
  await expect(last.locator('b')).toHaveText([
    'You caught it.',
    `${high} of 60`,
    String(low),
    'leak',
    'Mail from Turkey',
    'How strict should it be?',
    'Your own message',
  ]);
  await expect(last).toContainText(`It still got ${60 - low} of 60 wrong`);
  await expect(last).not.toContainText(/[*{}]/);
  await expect(last.locator('.island')).toBeVisible();
  // An instruction that was still waiting for its turn must not come now
  await page.waitForTimeout(3000);
  await expect(message(page)).toHaveText('');
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  expect(await saved(page)).toMatchObject({ night: 5, reached: 5, letter: 0 });
  await press(page, 'Clerk’s notebook');
  await expect(page.getByRole('heading', { name: 'Naive Bayes and data leakage' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Night 4' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await press(page, 'Close');
  await press(page, 'Leave the customs office');
  await expect(page.getByText('Night 4 is over. Still waiting at the customs desk')).toBeVisible();
  await press(page, 'Play a night again');
  await press(page, 'Night 4');
  await expect(page.locator('.mail:not(.ghost)')).toBeVisible({ timeout: 12_000 });
  expect(await saved(page)).toMatchObject({ night: 4, reached: 5 });
  expect(errors).toEqual([]);
});
