import { expect, test } from 'vitest';
import { cost, findAll, normalize, split } from '../../src/nlp/pieces';

const KING = 'The king is singing and bringing a ring.';

test('letters cost one bite each, punctuation is free', () => {
  expect(cost(KING, [])).toBe(32);
});

test('a piece costs one bite anywhere', () => {
  expect(cost(KING, ['king'])).toBe(29);
  expect(cost(KING, ['ing'])).toBe(20);
});

test('uses the fewest bites, not the first match', () => {
  expect(split('lighthouse', ['light', 'house', 'lighth']).cost).toBe(2);
});

test('keeps the original capitals and says which piece was used', () => {
  expect(split('The.', ['the']).parts).toEqual([
    { text: 'The', start: 0, piece: 'the' },
    { text: '.', start: 3, piece: null },
  ]);
});

test('finds pieces inside words, by word and position', () => {
  expect(findAll(KING, 'ing')).toHaveLength(6);
  expect(findAll('A ring', 'ing')).toEqual([{ word: 1, start: 1 }]);
});

test('Turkish letters are letters', () => {
  expect(cost('ışık', [])).toBe(4);
  expect(normalize('Çok, GÜZEL!')).toBe('çokgüzel');
});

test('positions still match the original word when lower case changes its length', () => {
  const { parts } = split('İzmir', ['mir']);
  expect(parts.map((p) => p.text).join('')).toBe('İzmir');
  expect(parts.at(-1)).toEqual({ text: 'mir', start: 2, piece: 'mir' });
});

test('empty text costs nothing', () => {
  expect(cost('', ['a'])).toBe(0);
  expect(findAll('abc', '')).toEqual([]);
});
