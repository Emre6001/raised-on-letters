import { describe, expect, test } from 'vitest';
import { guess, options, train, words, writeLine } from '../../src/nlp/ngram';
import { makeRng } from '../../src/nlp/rng';

const m = train(['The tide is out.', 'The tide is late.', 'The boat is late.']);

test('words are lower case, and a stop is a word of its own', () => {
  expect(words("Don't wait. GO!")).toEqual(["don't", 'wait', '.', 'go', '.']);
  expect(words('Işık çok güzel, İzmir')).toEqual(['ışık', 'çok', 'güzel', 'izmir']);
  expect(words('My friend and I')).toEqual(['my', 'friend', 'and', 'i']);
  expect(words('🙂 ... ')).toEqual(['.']);
});

test('the same seed gives the same numbers, from 0 up to 1', () => {
  const a = makeRng(7);
  const b = makeRng(7);
  const list = Array.from({ length: 1000 }, a);
  expect(Array.from({ length: 1000 }, b)).toEqual(list);
  expect(list.every((v) => v >= 0 && v < 1)).toBe(true);
  expect(list.reduce((x, y) => x + y) / 1000).toBeCloseTo(0.5, 1);
  expect(makeRng(8)()).not.toBe(list[0]);
});

describe('guessing the next word', () => {
  test('counts pairs', () =>
    expect(options(m, ['the'], 1)).toEqual([
      { word: 'tide', count: 2 },
      { word: 'boat', count: 1 },
    ]));
  test('a longer memory looks further back', () => {
    expect(options(m, ['boat', 'is'], 2)).toEqual([{ word: 'late', count: 1 }]);
    expect(guess(m, ['is'], 1)).toBe('late');
  });
  test('knows how letters begin', () => expect(guess(m, [], 2)).toBe('the'));
  test('unseen context gives null', () => expect(guess(m, ['a', 'purple'], 2)).toBeNull());
  test('a tie gives null', () => expect(guess(train(['a b.', 'a c.']), ['a'], 1)).toBeNull());
  test('ordinary words cannot clash with built-in names', () =>
    expect(guess(train(['the constructor toString']), ['constructor'], 1)).toBe('tostring'));
});

describe('writing', () => {
  const line = (seed: number, daring: number, memory = 1) =>
    writeLine(m, { memory, daring, rng: makeRng(seed) });

  test('same seed, same line', () => expect(line(3, 0.8)).toEqual(line(3, 0.8)));

  test('text and broken-pair counts agree', () => {
    for (let seed = 0; seed < 200; seed++) {
      const { text, broken } = line(seed, seed % 2 ? 0.3 : 3);
      const said = text.split(' ');
      expect(said.length).toBeGreaterThanOrEqual(3);
      expect(said.length).toBeLessThanOrEqual(12);
      const unseen = said.filter(
        (w, i) => !options(m, said.slice(0, i), 1).some((o) => o.word === w),
      );
      expect(broken).toBe(unseen.length);
    }
  });

  test('more daring breaks more', () => {
    const total = (daring: number) => {
      let sum = 0;
      for (let seed = 0; seed < 100; seed++) sum += line(seed, daring).broken;
      return sum;
    };
    expect(total(0.2)).toBeLessThan(total(1));
    expect(total(1)).toBeLessThan(total(3));
  });

  test('ends even with one known word, and with no daring at all', () => {
    const tiny = writeLine(train(['x.']), { memory: 2, daring: 0, rng: makeRng(1) });
    expect(tiny.text.split(' ').length).toBeGreaterThanOrEqual(3);
  });
  test('knowing nothing, it says nothing', () =>
    expect(writeLine(train([]), { memory: 1, daring: 1, rng: makeRng(1) })).toEqual({
      text: '',
      broken: 0,
    }));
});
