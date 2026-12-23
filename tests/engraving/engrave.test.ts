import { expect, test } from 'vitest';
import { cover, engravePixels, heightOf } from '../../src/engraving/engrave';

const N = 120;
function disc(radius: number) {
  const mask = new Uint8Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) if (Math.hypot(x - 60, y - 60) < radius) mask[y * N + x] = 255;
  return mask;
}

test('a wider line covers more, and never leaves 0 to 1', () => {
  const share = (k: number) => {
    let sum = 0;
    for (let u = 0; u < 600; u++) {
      const c = cover(u / 10, k, 6);
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThanOrEqual(1);
      sum += c / 600;
    }
    return sum;
  };
  expect(share(0.2)).toBeLessThan(share(0.5));
  expect(share(0.5)).toBeCloseTo(0.5, 1);
});

test('height is highest in the middle and fades towards the edge', () => {
  const h = heightOf(disc(45), N, N);
  const at = (x: number) => h[60 * N + x] ?? 0;
  expect(at(60)).toBeGreaterThan(at(25));
  expect(at(25)).toBeGreaterThan(at(5));
  expect(h.every((v) => v >= 0 && v <= 255)).toBe(true);
});

test('pixels outside the shape stay empty, the outline is solid ink', () => {
  const mask = disc(45);
  const px = engravePixels(mask, heightOf(mask, N, N), N, N, { ink: '#9E1C36', pitch: 6 });
  expect(px[3]).toBe(0);
  const left = (60 * N + 16) * 4;
  expect([...px.slice(left, left + 4)]).toEqual([158, 28, 54, 255]);
});

test('light falls from the upper left: the lower right carries more ink', () => {
  const mask = disc(50);
  const px = engravePixels(mask, heightOf(mask, N, N), N, N, { ink: '#000000', pitch: 6 });
  const ink = (cx: number, cy: number) => {
    let sum = 0;
    for (let y = cy - 9; y < cy + 9; y++)
      for (let x = cx - 9; x < cx + 9; x++) sum += 255 - (px[(y * N + x) * 4] ?? 0);
    return sum;
  };
  expect(ink(80, 80)).toBeGreaterThan(ink(40, 40) * 1.3);
});
