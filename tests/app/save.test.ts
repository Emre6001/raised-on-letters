import { expect, test } from 'vitest';
import { fresh, load, type Save, store } from '../../src/app/save';
import { ENDING_WORDS } from '../../src/rules/old-letter';

const memory = (first?: string) => {
  const kept = new Map(first === undefined ? [] : [['raised-on-letters', first]]);
  return {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
  } as unknown as Storage;
};
const full: Save = {
  version: 4,
  seed: 42,
  creature: {
    name: 'Mırıl',
    about: 'It likes rain.',
    card: 'surprise',
    quirk: 'risk',
    strokes: [
      [
        [100, 100],
        [300, 120],
        [200, 300],
      ],
    ],
    eye: [150, 140],
  },
  night: 1,
  reached: 1,
  letter: 4,
  pieces: ['boat', 'ing'],
  eaten: ['It likes rain.', 'The king is singing.'],
  bestLine: '',
  found: [],
  desk: [],
  sound: { voices: false, effects: true, music: false },
  calm: false,
};
/** The same game as Release 1 kept it. */
const release1 = (change: object) => {
  const { reached: _, found: __, desk: ___, ...old } = full;
  return { ...old, version: 2, ...change };
};
const isFresh = (s: Save) => expect({ ...s, seed: 0 }).toEqual({ ...fresh(), seed: 0 });

test('round trip keeps everything', () => {
  const storage = memory();
  expect(store(storage, full)).toBe(true);
  expect(load(storage)).toEqual(full);
});

test.each([
  '',
  '{',
  '{"version":99}',
  '{"version":1,"night":7}',
  'null',
  '[]',
  JSON.stringify({ ...full, letter: 99 }),
  JSON.stringify({ ...full, letter: 1.5 }),
  JSON.stringify({ ...full, pieces: [3] }),
  JSON.stringify({ ...full, eaten: 'all' }),
  JSON.stringify({ ...full, sound: { voices: true } }),
  JSON.stringify({ ...full, creature: { name: 'x' } }),
  // Nobody gets this far without a creature
  JSON.stringify({ ...full, creature: null }),
  JSON.stringify({ ...full, creature: null, letter: 0, night: 2 }),
  JSON.stringify({ ...full, creature: null, letter: 0, reached: 2 }),
  JSON.stringify({ ...full, night: 3, reached: 2 }),
  JSON.stringify({ ...full, reached: 6 }),
  JSON.stringify({ ...full, found: [1] }),
  JSON.stringify({ ...full, found: ['nonsense'] }),
  JSON.stringify({ ...full, desk: ['nonsense'] }),
  JSON.stringify({ ...full, desk: ['own', 'own'] }),
])('damaged save starts fresh: %s', (saved) => isFresh(load(memory(saved))));

// Night 1 had a letter more, between the boat letter and the sealed one
test.each([
  [2, 2],
  [3, 3],
  [4, 3],
  [5, 4],
])(
  'an older save keeps its creature and its place in Night 1: letter %i becomes %i',
  (was, now) => {
    const old = {
      ...release1({ version: 1 }),
      letter: was,
      pieces: ['a', 'b', 'c', 'd', 'e', 'f'],
    };
    const kept = load(memory(JSON.stringify(old)));
    expect(kept).toEqual({
      ...full,
      letter: now,
      pieces: was < 3 ? old.pieces : old.pieces.slice(0, 4),
    });
  },
);

test('an older save in Night 2 is not moved', () => {
  const old = release1({ version: 1, night: 2, letter: 3, pieces: ['a', 'b', 'c', 'd', 'e'] });
  expect(load(memory(JSON.stringify(old)))).toMatchObject({ ...old, version: 4, reached: 2 });
});

test('a finished Release 1 game continues at the market', () => {
  const old = release1({ night: 'done', letter: 0, bestLine: 'the boat is late' });
  const kept = load(memory(JSON.stringify(old)));
  expect(kept).toEqual({ ...old, version: 4, night: 3, reached: 3, found: [], desk: [] });
});

test('a version 2 game in the middle of Night 2 keeps its place', () => {
  const kept = load(memory(JSON.stringify(release1({ night: 2, letter: 2 }))));
  expect(kept).toMatchObject({ night: 2, reached: 2, letter: 2 });
});

test('a game that finished Night 3 continues at the customs office', () => {
  const { desk: _, ...rest } = full;
  const old = { ...rest, version: 3, night: 4, reached: 4, letter: 0, found: ['ombeen'] };
  expect(load(memory(JSON.stringify(old)))).toEqual({ ...old, version: 4, desk: [] });
});

test('all words that the customs desk finds are kept', () => {
  const later: Save = { ...full, night: 5, reached: 5, letter: 0, found: [...ENDING_WORDS] };
  expect(load(memory(JSON.stringify(later)))).toEqual(later);
});

test('found words of the old letter are kept', () => {
  const later: Save = { ...full, night: 2, reached: 4, letter: 1, found: ['ombeen'] };
  expect(load(memory(JSON.stringify(later)))).toEqual(later);
  const last: Save = { ...later, night: 5, reached: 5, letter: 0, desk: ['own', 'turkey'] };
  expect(load(memory(JSON.stringify(last)))).toEqual(last);
});

test('blocked storage: load gives a fresh save, store returns false, nothing throws', () => {
  const blocked = {
    getItem() {
      throw new Error('denied');
    },
    setItem() {
      throw new Error('full');
    },
  } as unknown as Storage;
  for (const storage of [null, blocked]) {
    isFresh(load(storage));
    expect(store(storage, full)).toBe(false);
  }
});
