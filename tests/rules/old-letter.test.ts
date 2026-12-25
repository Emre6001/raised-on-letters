import { expect, test } from 'vitest';
import night1 from '../../content/night1.json';
import { countOf, ENDING_WORDS, type Part, partsOf } from '../../src/rules/old-letter';

const island = night1.letters.find((l) => l.id === 'island')?.text ?? '';
const wordsIn = (parts: (Part | string)[]) => parts.filter((p) => typeof p !== 'string');

test('at first nothing is found', () => {
  expect(countOf([])).toEqual({ found: 0, all: 12 });
  expect(wordsIn(partsOf([])).some((p) => p.meaning)).toBe(false);
});

test('the parts together are exactly the letter', () => {
  for (const found of [[], ['ombeen']])
    expect(
      partsOf(found)
        .map((p) => (typeof p === 'string' ? p : p.island))
        .join(''),
    ).toBe(island);
});

test('a found word shows what it means and which ending is still open', () => {
  const words = wordsIn(partsOf(['ombeen']));
  expect(words.filter((p) => p.meaning)).toEqual([
    { island: 'ombeen', meaning: 'sea', open: 'en' },
  ]);
  // They look like English, but nothing proves them yet
  for (const word of ['Broder', 'old', 'burn']) expect(words).toContainEqual({ island: word });
});

test('a word counts once, and a word that is not in the letter not at all', () => {
  expect(countOf(['ombeen', 'ombeen'])).toEqual({ found: 1, all: 12 });
  expect(countOf(['ombe', ''])).toEqual({ found: 0, all: 12 });
});

test('five words of the letter end in -en, as the last page of Night 3 says', () => {
  const words = partsOf([]).flatMap((p) => (typeof p === 'string' ? [] : [p.island]));
  expect(words.filter((w) => w.endsWith('en'))).toHaveLength(5);
});

test('after the desk five words can be read, and no ending is open', () => {
  expect([...ENDING_WORDS].sort()).toEqual(['lampen', 'nikten', 'ombeen', 'sisteren', 'vindoven']);
  expect(countOf(ENDING_WORDS)).toEqual({ found: 5, all: 12 });
  const read = wordsIn(partsOf(ENDING_WORDS)).filter((p) => p.meaning);
  expect(read).toEqual([
    { island: 'Nikten', meaning: 'The night' },
    { island: 'ombeen', meaning: 'the sea' },
    { island: 'Lampen', meaning: 'The lamp' },
    { island: 'vindoven', meaning: 'the window' },
    { island: 'Sisteren', meaning: 'The sister' },
  ]);
});
