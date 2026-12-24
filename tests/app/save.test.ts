import { expect, test } from 'vitest';
import { fresh, load, type Save, store } from '../../src/app/save';

const memory = (first?: string) => {
  const kept = new Map(first === undefined ? [] : [['raised-on-letters', first]]);
  return {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
  } as unknown as Storage;
};
const full: Save = {
  version: 2,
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
  letter: 4,
  pieces: ['boat', 'ing'],
  eaten: ['It likes rain.', 'The king is singing.'],
  bestLine: '',
  sound: { voices: false, effects: true, music: false },
  calm: false,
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
])('damaged save starts fresh: %s', (saved) => isFresh(load(memory(saved))));

test.each([true, false])(
  'a save from before there were three switches is kept, muted: %s',
  (muted) => {
    const { sound: _, ...rest } = full;
    const on = !muted;
    const kept = load(memory(JSON.stringify({ ...rest, muted })));
    expect(kept).toEqual({ ...full, sound: { voices: on, effects: on, music: on } });
  },
);

// Night 1 had a letter more, between the boat letter and the sealed one
test.each([
  [2, 2],
  [3, 3],
  [4, 3],
  [5, 4],
])(
  'an older save keeps its creature and its place in Night 1: letter %i becomes %i',
  (was, now) => {
    const old = { ...full, version: 1, letter: was, pieces: ['a', 'b', 'c', 'd', 'e', 'f'] };
    const kept = load(memory(JSON.stringify(old)));
    expect(kept).toEqual({
      ...full,
      letter: now,
      pieces: was < 3 ? old.pieces : old.pieces.slice(0, 4),
    });
  },
);

test('an older save in Night 2 is not moved', () => {
  const old = { ...full, version: 1, night: 2, letter: 3, pieces: ['a', 'b', 'c', 'd', 'e'] };
  expect(load(memory(JSON.stringify(old)))).toEqual({ ...old, version: 2 });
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
