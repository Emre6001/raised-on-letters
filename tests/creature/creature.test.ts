import { expect, test } from 'vitest';
import type { Stroke } from '../../src/creature/body';
import { drawn, revive, toSaved } from '../../src/creature/creature';

const circle: Stroke = Array.from({ length: 40 }, (_, i) => [
  Math.round(240 + 90 * Math.cos(i / 6)),
  Math.round(240 + 90 * Math.sin(i / 6)),
]);

test('a drawn creature comes back from its save exactly as it was', () => {
  const one = drawn({
    name: 'Mırıl',
    about: 'It likes rain.',
    strokes: [circle],
    eye: [270, 230],
    card: 'surprise',
    quirk: 'risk',
  });
  const back = revive(JSON.parse(JSON.stringify(toSaved(one))));
  expect(back).toEqual(one);
  expect(back?.shape.eye).toEqual([270, 230]);
  expect(back?.shape.mouth[0]).toBeGreaterThan(270);
});

test.each([
  null,
  {},
  { name: 'x' },
  { name: 'x', about: 'y', card: 'none', quirk: 'steady', strokes: [] },
  { name: 'x', about: 'y', card: 'none', quirk: 'steady', strokes: [[['a', 1]]], eye: [1, 2] },
  { name: 'x', about: 'y', card: 'none', quirk: 'evil', strokes: [circle], eye: [1, 2] },
  { name: 'x', about: 'y', card: 'none', quirk: 'steady', readymade: 'dragon' },
])('a damaged creature is refused, not guessed at: %j', (saved) =>
  expect(revive(saved)).toBeNull(),
);
