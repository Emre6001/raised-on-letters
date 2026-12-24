import { expect, test } from 'vitest';
import { bag, sort, train } from '../../src/nlp/classifier';

const mail = [
  { tray: 'danger', words: bag('Pay now') },
  { tray: 'junk', words: bag('Big sale now') },
];
const m = train(mail);

test('a word speaks for the tray it was seen in', () => {
  const s = sort(m, bag('Pay!'));
  expect(s.tray).toBe('danger');
  // ln((1.2 / 2.8) / (0.2 / 3.8))
  expect(s.reasons).toEqual([{ word: 'pay', weight: expect.closeTo(2.097, 3) }]);
});
test('only words that speak for the tray are reasons, the strongest first', () => {
  const s = sort(m, bag('Big sale, pay now'));
  expect(s.tray).toBe('junk');
  expect(s.reasons.map((r) => r.word)).toEqual(['big', 'sale']);
});
test('a word counts once per email', () =>
  expect(bag('Sale, SALE and sale 50%!')).toEqual(new Set(['sale', 'and'])));
test('Turkish capitals become the right letters', () =>
  expect(bag('İyi günler, ISPANAK yağmur')).toContain('ıspanak'));
test('it says nothing about words it does not know', () => {
  expect(sort(m, bag('Merhaba')).tray).toBeNull();
  expect(sort(m, bag('Merhaba')).reasons).toEqual([]);
});
test('an empty text and nothing learned give no error', () => {
  expect(sort(m, bag('')).tray).toBeNull();
  expect(sort(train([]), bag('pay')).tray).toBeNull();
});
test('the order of the emails does not matter', () => {
  const back = train([...mail].reverse());
  for (const text of ['Pay!', 'sale now', 'now'])
    expect(sort(back, bag(text))).toEqual(sort(m, bag(text)));
});
