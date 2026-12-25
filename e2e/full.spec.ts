import { expect, test } from '@playwright/test';
import {
  byHand,
  chooseReadymade,
  dial,
  dragBetween,
  findTwins,
  hole,
  hurry,
  learnFromThree,
  loose,
  playDesk,
  press,
  saved,
  sortSix,
  tieTwins,
  toTheEnd,
  weather,
  write,
} from './hands';
import { tearByDragging, watchErrors } from './helpers';

/** Each ready-made creature has another quirk. The browsers share the work. */
const PLAYS: Record<string, [name: string, quirk: string, muted: boolean][]> = {
  desktop: [
    ['Pell', 'steady', false],
    ['Quarrel', 'risk', true],
  ],
  phone: [
    ['Tib', 'forgetful', false],
    ['Old Crate', 'repeater', false],
  ],
};
PLAYS.webkit = Object.values(PLAYS).flat();

for (const [project, plays] of Object.entries(PLAYS))
  for (const [name, quirk, muted] of plays)
    test(`${project}: from the first page to the customs desk with ${name}${muted ? ', muted' : ''}`, async ({
      page,
      hasTouch,
    }, info) => {
      test.skip(info.project.name !== project, 'Another browser plays this one');
      test.setTimeout(240_000);
      const errors = watchErrors(page);
      await hurry(page);
      await page.goto('/');
      if (muted) {
        await press(page, 'Settings');
        for (const channel of ['Voices', 'Game sounds', 'Music'])
          await page.getByLabel(channel).uncheck();
        await press(page, 'Close');
      }
      await press(page, 'Start');
      await press(page, 'Skip');
      await chooseReadymade(page, name);
      expect(await saved(page)).toMatchObject({ creature: { name, quirk } });

      await tearByDragging(page, 'house', !!hasTouch);
      await toTheEnd(page, byHand(page, !!hasTouch), false);
      await press(page, 'Close the counter');

      await press(page, 'Go to the harbour');
      await expect(page.locator('.night2[data-busy="no"]')).toBeAttached();
      for (const [i, word] of ['hat', 'boat', 'harbour'].entries()) {
        await dragBetween(page, hole(page, i), loose(page, word), !!hasTouch);
        await expect(hole(page, i)).toHaveText(word);
      }
      await press(page, 'Next letter');
      await write(page);
      await press(page, 'Next letter');
      await dial(page, 2);
      await write(page);
      await press(page, 'Into the storm');
      await dial(page, 0.6);
      await weather(page);
      await page.getByRole('button', { name: /^Keep/ }).first().click();
      await press(page, 'Leave the harbour');
      await expect(page.getByRole('img', { name: `A stamp with ${name}` })).toBeVisible();
      expect((await saved(page)).bestLine).not.toBe('');
      await press(page, 'Close');

      await press(page, 'Go to the market');
      await press(page, 'Close');
      const ready = page.locator('.night3[data-busy="no"]');
      await ready.waitFor();
      const ombe = page.getByRole('button', { name: 'ombe', exact: true });
      await dragBetween(page, ombe, page.locator('.plank').first(), !!hasTouch);
      await press(page, 'Next');
      for (const n of [1, 3]) await page.locator('.clue').nth(n).click();
      await press(page, 'Let it eat');
      await press(page, 'Look at the old letter');
      await press(page, 'Close');
      await press(page, 'Next');
      for (const n of [1, 2, 4]) {
        await ready.waitFor();
        await page.locator('.clue').nth(n).click();
      }
      await press(page, 'Next');
      await press(page, 'Leave the market');
      await expect(page.getByText('Night 3 is over.')).toBeVisible();
      expect(await saved(page)).toMatchObject({ night: 4, reached: 4, found: ['ombeen'] });

      await press(page, 'Go to the customs office');
      await sortSix(page);
      await learnFromThree(page);
      await press(page, 'Next');
      await press(page, 'Start the exam');
      await press(page, 'Look closer');
      await findTwins(page);
      await tieTwins(page);
      await press(page, 'Next');
      await press(page, 'Leave the customs office');
      await expect(page.getByText('Night 4 is over.')).toBeVisible();
      expect(await saved(page)).toMatchObject({ night: 5, reached: 5, letter: 0 });

      await press(page, 'Go to the customs desk');
      await playDesk(page, !!hasTouch);
      await press(page, 'Leave the desk');
      await expect(page.getByText('you have seen the whole customs desk')).toBeVisible();
      expect((await saved(page)).desk).toEqual(['turkey', 'strict', 'own']);
      await press(page, 'See your stamp');
      await expect(page.getByRole('img', { name: `A stamp with ${name}` })).toBeVisible();
      expect(errors).toEqual([]);
    });
