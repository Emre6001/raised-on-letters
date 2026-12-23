import { expect, test } from 'vitest';
import content from '../../content/intro.json';
import { cueAt, frameTime, schedule } from '../../src/scenes/intro/timeline';

const lines = [
  { id: 'a', scene: 'one', text: 'A', seconds: 2 },
  { id: 'b', scene: 'two', text: 'B', seconds: 3 },
];

test('scenes follow each other with a pause after every line', () => {
  const { cues, total } = schedule(lines, 0.5);
  expect(cues.map((c) => [c.id, c.start, c.end])).toEqual([
    ['a', 0, 2.5],
    ['b', 2.5, 6],
  ]);
  expect(total).toBe(6);
});

test('any moment belongs to one scene, and the end stays on the last picture', () => {
  const plan = schedule(lines, 0.5);
  expect(cueAt(plan, 0)).toMatchObject({ index: 0, progress: 0, local: 0 });
  expect(cueAt(plan, 1.25)).toMatchObject({ index: 0, progress: 0.5 });
  expect(cueAt(plan, 2.5)).toMatchObject({ index: 1, progress: 0 });
  expect(cueAt(plan, 99)).toMatchObject({ index: 1, progress: 1 });
});

test('the whole intro stays under 45 seconds', () => {
  expect(schedule(content.lines, content.gap).total).toBeLessThan(45);
});

test('a slow computer keeps up with the narrator, but a hidden page pauses the story', () => {
  expect(frameTime(16)).toBeCloseTo(0.016);
  expect(frameTime(400)).toBeCloseTo(0.4);
  expect(frameTime(60_000)).toBeLessThanOrEqual(0.5);
});
