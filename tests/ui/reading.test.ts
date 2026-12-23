import { expect, test } from 'vitest';
import night1 from '../../content/night1.json';
import { readingTime } from '../../src/ui/reading';

test('a message stays longer the more there is to read', () => {
  expect(readingTime('')).toBe(0);
  expect(readingTime('It is awake again. Let it eat.')).toBeGreaterThan(2500);
  const all = [...Object.values(night1.messages), ...night1.letters.map((l) => l.say)];
  for (const say of all) expect(readingTime(say)).toBeGreaterThanOrEqual(1000 + say.length * 60);
});
