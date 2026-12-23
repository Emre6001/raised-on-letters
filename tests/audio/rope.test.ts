import { expect, test } from 'vitest';
import { creak, grip, haul, knock } from '../../src/audio/rope';

const RATE = 24_000;
/** The average pitch, where loud parts count more: how fast the wave moves for its size. */
function pitch(wave: Float32Array) {
  let [moved, size] = [0, 0];
  for (let i = 1; i < wave.length; i++) {
    moved += ((wave[i] ?? 0) - (wave[i - 1] ?? 0)) ** 2;
    size += (wave[i] ?? 0) ** 2;
  }
  return (Math.sqrt(moved / size) * RATE) / (2 * Math.PI);
}
const loudness = (wave: Float32Array) =>
  Math.sqrt(wave.reduce((sum, s) => sum + s * s, 0) / wave.length);
/** When the separate ticks of a creak begin, in seconds. */
function ticks(wave: Float32Array) {
  const step = RATE * 0.004;
  const level = Array.from({ length: Math.floor(wave.length / step) }, (_, i) =>
    loudness(wave.subarray(i * step, (i + 1) * step)),
  );
  return level.flatMap((l, i) =>
    i && l > 0.03 && l > (level[i - 1] ?? 0) * 1.5 ? [i * 0.004] : [],
  );
}

test('a tight rope creaks in many small ticks, not in one sweep', () => {
  const at = ticks(creak(RATE, 5, 1));
  expect(at.length).toBeGreaterThan(7);
  const gaps = at.slice(1).map((t, i) => t - (at[i] ?? 0));
  expect(Math.max(...gaps) / Math.min(...gaps), 'the ticks are uneven').toBeGreaterThan(1.8);
});

test('the measure of pitch is right for a plain tone', () => {
  const tone = Float32Array.from({ length: RATE }, (_, i) =>
    Math.sin((2 * Math.PI * 300 * i) / RATE),
  );
  expect(pitch(tone)).toBeCloseTo(300, 0);
});

test('a creak does not rise in pitch like a whip', () => {
  const wave = creak(RATE, 5, 1);
  const third = Math.floor(wave.length / 3);
  expect(pitch(wave.subarray(2 * third)) / pitch(wave.subarray(0, third))).toBeLessThan(1.25);
});

test('a thick rope creaks lower than a thin one', () => {
  expect(pitch(creak(RATE, 8, 1))).toBeLessThan(pitch(creak(RATE, 2, 1)) * 0.85);
});

test('the same seed gives the same sound, another seed another one', () => {
  expect(creak(RATE, 5, 1)).toEqual(creak(RATE, 5, 1));
  expect(creak(RATE, 5, 2)).not.toEqual(creak(RATE, 5, 1));
});

test('every rope sound is audible, never too loud, and ends in silence', () => {
  for (const wave of [creak(RATE, 5, 1), grip(RATE, 1), haul(RATE, 1), knock(RATE)]) {
    expect(Math.max(...wave.map(Math.abs))).toBeLessThanOrEqual(1);
    expect(loudness(wave)).toBeGreaterThan(0.03);
    expect(Math.abs(wave.at(-1) ?? 1)).toBeLessThan(0.02);
    expect(Math.abs(wave[0] ?? 1)).toBeLessThan(0.05);
  }
});
