import { expect, test } from 'vitest';
import { makeRng } from '../../src/nlp/rng';
import { CARDS, dials, QUIRKS, resolveCard } from '../../src/rules/quirks';

test('each quirk changes the dials exactly as the spec says', () => {
  expect(dials('steady')).toEqual({ memory: [1, 4], daring: [0.1, 2], daringStart: 0.1 });
  expect(dials('forgetful')).toEqual({ memory: [1, 2], daring: [0.1, 2], daringStart: 0.1 });
  expect(dials('risk')).toEqual({ memory: [1, 4], daring: [0.6, 2], daringStart: 1.6 });
  expect(dials('repeater')).toEqual({ memory: [2, 4], daring: [0.1, 1], daringStart: 0.1 });
});

test('no quirk plays exactly like steady', () => {
  for (let seed = 0; seed < 20; seed++) expect(resolveCard('none', makeRng(seed))).toBe('steady');
});

test('a chosen quirk stays what it is, and a surprise can be any of the four', () => {
  for (const quirk of QUIRKS) expect(resolveCard(quirk, makeRng(1))).toBe(quirk);
  const seen = new Set(Array.from({ length: 100 }, (_, i) => resolveCard('surprise', makeRng(i))));
  expect([...seen].sort()).toEqual([...QUIRKS].sort());
});

test('there are six cards, and "no quirk" comes first', () => {
  expect(CARDS).toHaveLength(6);
  expect(CARDS[0]).toBe('none');
});
