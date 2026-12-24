import { expect, test } from 'vitest';
import { alike, nearest, train } from '../../src/nlp/neighbours';

const m = train(['The tea was hot. The tea was cold.', 'We rowed across the lake.']);

test('words with the same company are alike', () => expect(alike(m, 'hot', 'cold')).toBeCloseTo(1));
test('words with other company are not', () => expect(alike(m, 'hot', 'rowed')).toBe(0));
test('a word is exactly like itself', () => expect(alike(m, 'lake', 'lake')).toBeCloseTo(1));
test('the order does not matter', () =>
  expect(alike(m, 'tea', 'was')).toBeCloseTo(alike(m, 'was', 'tea'), 10));
test('capitals do not matter', () => expect(alike(m, 'Hot', 'COLD')).toBeCloseTo(1));
test('two places away is still company, three is not', () => {
  // "b" stands beside both ends, but the ends only share it up to two places
  const far = train(['a b c d. e b c f.']);
  expect(alike(far, 'd', 'f')).toBeCloseTo(1);
  expect(alike(train(['x o o y. z o o y.']), 'x', 'z')).toBeCloseTo(1);
  expect(alike(train(['x one two three. z four five three.']), 'x', 'z')).toBe(0);
});
test('company stops at the end of a sentence', () => {
  expect(alike(train(['Red hen. Blue hen.']), 'red', 'blue')).toBeCloseTo(1);
  expect(alike(train(['Red! Hen? Blue hen.']), 'red', 'blue')).toBe(0);
});
test('an unknown word is like nothing', () => {
  expect(alike(m, 'ombe', 'lake')).toBe(0);
  expect(alike(m, 'ombe', 'ombe')).toBe(0);
});
test('nothing learned gives no error', () =>
  expect(nearest(train([]), 'ombe', ['sea'])).toEqual({ word: 'sea', score: 0 }));
test('finds the nearest of the words it may choose', () => {
  const found = nearest(m, 'hot', ['lake', 'cold']);
  expect(found.word).toBe('cold');
  expect(found.score).toBeCloseTo(1);
});
