import { expect, test } from 'vitest';
import { babble, checkPlayerText, fromNote } from '../../src/creature/speech';
import { train, writeLine } from '../../src/nlp/ngram';
import { makeRng } from '../../src/nlp/rng';
import { QUIRKS } from '../../src/rules/quirks';

test.each(['', '   ', '🙂🙂', '...', '123'])('refuses text with no words: %j', (s) => {
  const checked = checkPlayerText(s);
  expect(checked.ok).toBe(false);
  if (!checked.ok) expect(checked.say).not.toBe('');
});

test.each([
  'Işık çok güzel',
  'x',
  'word '.repeat(500),
  'a'.repeat(900),
  '🙂 hi '.repeat(200),
  '<img src=x onerror=alert(1)>',
])('accepts and trims to 300 characters, and can speak from it', (s) => {
  const checked = checkPlayerText(`  ${s}\n\n`);
  expect(checked.ok).toBe(true);
  if (!checked.ok) return;
  expect(checked.text.length).toBeLessThanOrEqual(300);
  expect(checked.text).toBe(checked.text.trim());
  expect(checked.text).not.toMatch(/[\uD800-\uDBFF]$/);
  for (let seed = 0; seed < 20; seed++)
    expect(
      writeLine(train([checked.text]), { memory: 2, daring: 0.8, rng: makeRng(seed) }).text,
    ).not.toBe('');
});

const joins = (word: string, pieces: string[]): boolean =>
  word === '' || pieces.some((p) => word.startsWith(p) && joins(word.slice(p.length), pieces));

test('babble only joins pieces it was taught, and never returns an exact word it has eaten', () => {
  const pieces = ['boat', 'house', 'keep', 'light', 'the', 'ing'];
  const eaten = ['The lighthouse keeper keeps the light.', 'Boat house keeping'];
  const said = new Set<string>();
  for (let seed = 0; seed < 300; seed++) {
    const word = babble(pieces, eaten, makeRng(seed));
    said.add(word);
    expect(joins(word, pieces), word).toBe(true);
    expect(['lighthouse', 'boat', 'house', 'keeping', 'light', 'the']).not.toContain(word);
  }
  expect(said.size).toBeGreaterThan(5);
});

test('babble has something to say with one piece, and hums with none', () => {
  expect(babble(['king'], ['king'], makeRng(1))).toBe('kingking');
  expect(babble([], [], makeRng(1))).toBe('mm');
});

test('its first words are made only from what the player wrote about it', () => {
  const note = 'Ada likes rain. Ada is afraid of stairs, and of the sea.';
  const known = new Set(note.toLowerCase().match(/\p{L}+/gu));
  const said = new Set<string>();
  for (const quirk of QUIRKS)
    for (let seed = 0; seed < 100; seed++) {
      const line = fromNote(note, quirk, makeRng(seed));
      said.add(line);
      const parts = line.toLowerCase().match(/\p{L}+/gu) ?? [];
      expect(parts.length, line).toBeGreaterThan(0);
      expect(parts.length, line).toBeLessThanOrEqual(5);
      for (const w of parts) expect(known.has(w), w).toBe(true);
    }
  expect(said.size).toBeGreaterThan(3);
});

test('a note of one word is enough', () => {
  for (const quirk of QUIRKS) expect(fromNote('Hello!', quirk, makeRng(2))).toMatch(/hello/i);
});
