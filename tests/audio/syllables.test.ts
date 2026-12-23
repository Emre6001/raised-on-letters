import { expect, test } from 'vitest';
import { syllables } from '../../src/audio/syllables';

test.each([
  ['lighthouse', 3],
  ['boat', 1],
  ['hmm', 1],
  ['ışık', 2],
  ['why', 1],
  ['yes', 1],
  ['two words', 2],
  ['', 0],
  ['🙂 ...', 0],
])('%s has %i', (text, n) => expect(syllables(text)).toHaveLength(n));

test('keeps every consonant, and folds vowels into the five it can sing', () => {
  expect(syllables('güzel')).toEqual([
    { vowel: 'u', consonants: 'g' },
    { vowel: 'e', consonants: 'zl' },
  ]);
  expect(syllables('hmm')).toEqual([{ vowel: 'e', consonants: 'hmm' }]);
});
