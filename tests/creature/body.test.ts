import { expect, test } from 'vitest';
import { buildShape, mouthFor, type Stroke } from '../../src/creature/body';

const N = 480;
const arc = (x: number, y: number, r: number, from = 0, to = Math.PI * 2): Stroke =>
  Array.from({ length: 60 }, (_, i) => {
    const a = from + ((to - from) * i) / 59;
    return [x + r * Math.cos(a), y + r * Math.sin(a)];
  });
const solid = (s: ReturnType<typeof buildShape>, x: number, y: number) =>
  ((s.masks[0] as Uint8Array)[Math.round(y) * N + Math.round(x)] ?? 0) > 127;
const bounds = (s: ReturnType<typeof buildShape>) => {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++)
      if (solid(s, x, y)) {
        xs.push(x);
        ys.push(y);
      }
  return { left: Math.min(...minmax(xs)), right: Math.max(...minmax(xs)), ...tops(ys) };
};
const minmax = (v: number[]) => [
  v.reduce((a, b) => Math.min(a, b)),
  v.reduce((a, b) => Math.max(a, b)),
];
const tops = (v: number[]) => {
  const [top, bottom] = minmax(v) as [number, number];
  return { top, bottom };
};

test('a closed circle is filled, and nothing outside it is', () => {
  const s = buildShape([arc(240, 240, 100)]);
  expect(s.masks).toHaveLength(1);
  expect(solid(s, 240, 240)).toBe(true);
  expect(solid(s, 240, 120)).toBe(false);
  expect(s.feet).toBeGreaterThan(338);
  expect(s.feet).toBeLessThan(350);
});

test('a circle with a 10 px gap is still filled', () => {
  const s = buildShape([arc(240, 240, 100, 0.1 + 0.045, Math.PI * 2 - 0.045)]);
  expect(solid(s, 240, 240)).toBe(true);
});

test('two legs 30 px apart stay separate', () => {
  const s = buildShape([
    arc(240, 200, 90),
    [
      [225, 285],
      [225, 380],
    ],
    [
      [255, 285],
      [255, 380],
    ],
  ]);
  expect(solid(s, 225, 350)).toBe(true);
  expect(solid(s, 255, 350)).toBe(true);
  expect(solid(s, 240, 350)).toBe(false);
});

test('the eye is inside the body and in its upper half', () => {
  const s = buildShape([arc(240, 240, 100)]);
  expect(solid(s, ...s.eye)).toBe(true);
  expect(s.eye[1]).toBeLessThan(240);
});

test('the mouth is on the edge of the body, on the side of the eye', () => {
  const s = buildShape([arc(240, 240, 100)]);
  const [x, y] = s.mouth;
  expect(s.eye[0]).toBeLessThan(240);
  expect(x).toBeLessThan(s.eye[0]);
  expect(y).toBeGreaterThan(s.eye[1]);
  expect(solid(s, x, y)).toBe(true);
  expect(solid(s, x - 2, y)).toBe(false);
  // Moving the eye to the other side moves the mouth too
  const moved = mouthFor(s.masks[0] as Uint8Array, N, [300, 220]);
  expect(moved[0]).toBeGreaterThan(300);
});

test('one dot becomes a visible blob at least 40 px wide', () => {
  const s = buildShape([[[240, 240]]]);
  const { left, right, top, bottom } = bounds(s);
  expect(right - left + 1).toBeGreaterThanOrEqual(40);
  expect(bottom - top + 1).toBeGreaterThanOrEqual(40);
  expect(solid(s, ...s.eye)).toBe(true);
});

test('an open squiggle becomes a body as thick as its line', () => {
  const s = buildShape([
    Array.from({ length: 80 }, (_, i) => [60 + i * 4, 240 + 60 * Math.sin(i / 8)]),
  ]);
  const column = Array.from({ length: N }, (_, y) => solid(s, 60 + 4 * 25, y)).filter(Boolean);
  expect(column.length).toBeGreaterThanOrEqual(8);
  expect(column.length).toBeLessThan(24);
  expect(solid(s, ...s.eye)).toBe(true);
});

test('a pad scribbled full keeps an eye and a mouth, and finishes in under 200 ms', () => {
  const scribble: Stroke = Array.from({ length: 1000 }, (_, i) => [
    i % 2 ? 0 : 480,
    (i * 480) / 1000,
  ]);
  const from = performance.now();
  const s = buildShape([scribble]);
  expect(performance.now() - from).toBeLessThan(200);
  expect(solid(s, ...s.eye)).toBe(true);
  expect(solid(s, ...s.mouth)).toBe(true);
});

test('lines that leave the pad do no harm', () => {
  const s = buildShape([
    [
      [-200, 100],
      [900, 300],
    ],
  ]);
  expect(solid(s, ...s.eye)).toBe(true);
});

test('no strokes throws RangeError', () => {
  expect(() => buildShape([])).toThrow(RangeError);
  expect(() => buildShape([[]])).toThrow(RangeError);
});
