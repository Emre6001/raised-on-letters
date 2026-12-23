import { expect, test } from 'vitest';
import { fitText } from '../../src/ui/fit-text';

/** Every letter is half as wide as the text is high. */
const measure = (text: string, size: number) => [...text].length * size * 0.5;
const box = { width: 600, lines: 3, from: 60, to: 30, measure };

test('a short text keeps the largest size', () => {
  expect(fitText('the boat is late', box)).toEqual({ size: 60, lines: ['the boat is late'] });
});

test('a longer one breaks between words before it shrinks', () => {
  const { size, lines } = fitText('the captain says the ferry is late', box);
  expect(size).toBe(60);
  expect(lines).toEqual(['the captain says the', 'ferry is late']);
});

test('no line is ever too wide, and there are never too many', () => {
  for (const text of [
    'a'.repeat(300),
    'the captain and the ferry and the harbour '.repeat(9),
    '🐘'.repeat(90),
    '',
  ]) {
    const { size, lines } = fitText(text, box);
    expect(lines.length).toBeLessThanOrEqual(3);
    for (const line of lines) expect(measure(line, size)).toBeLessThanOrEqual(600);
  }
});

test('what does not fit ends in an ellipsis, and no emoji is cut in half', () => {
  const { lines } = fitText('🐘'.repeat(200), box);
  expect(lines.at(-1)).toMatch(/…$/);
  expect(lines.join('')).toMatch(/^(🐘)+…$/u);
});
