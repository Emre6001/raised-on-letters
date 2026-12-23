import { expect, test } from '@playwright/test';
import {
  byHand,
  chooseReadymade,
  dial,
  dragBetween,
  hole,
  hurry,
  loose,
  press,
  saved,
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
    test(`${project}: from the first page to the stamp with ${name}${muted ? ', muted' : ''}`, async ({
      page,
      hasTouch,
    }, info) => {
      test.skip(info.project.name !== project, 'Another browser plays this one');
      test.setTimeout(120_000);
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
      expect(errors).toEqual([]);
    });
