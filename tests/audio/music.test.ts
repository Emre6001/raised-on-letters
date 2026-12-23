import { expect, test } from 'vitest';
import { BARS, bar, ROUND } from '../../src/audio/music';

const round = (night: number) => Array.from({ length: ROUND }, (_, n) => bar(n, night)).flat();
/** The notes of G major, which the notes for a finished letter use too. */
const IN_KEY = [0, 2, 4, 6, 7, 9, 11];

test('the same bar always sounds the same', () => {
  expect(bar(5, 1)).toEqual(bar(5, 1));
});

test('every note is in one key and starts inside its bar', () => {
  for (const { note, beat } of round(7)) {
    expect(IN_KEY).toContain(note % 12);
    expect(beat).toBeGreaterThanOrEqual(0);
    expect(beat).toBeLessThan(3);
  }
});

test('it leaves room: few notes in a bar, and silence at the end of every round', () => {
  for (let n = 0; n < ROUND * 2; n++) expect(bar(n, 1).length).toBeLessThanOrEqual(4);
  for (let n = BARS; n < ROUND; n++) expect(bar(n, 7)).toEqual([]);
});

test('each night keeps the melody it had and adds to it', () => {
  const melody = (night: number) =>
    round(night)
      .filter((n) => n.melody)
      .map((n) => n.note);
  expect(melody(1).length).toBeGreaterThan(4);
  for (const night of [2, 3, 4, 5]) {
    const now = melody(night);
    expect(now.length).toBeGreaterThan(melody(night - 1).length);
    for (const note of melody(night - 1)) expect(now).toContain(note);
  }
});
