import { expect, test } from 'vitest';
import { bell, board, leaf, scale } from '../../src/audio/market';
import { creak, grip, haul, knock } from '../../src/audio/rope';
import { loudness, pitch, RATE } from '../helpers/wave';

const all = { board: board(RATE), leaf: leaf(RATE, 1), scale: scale(RATE, 0.1), bell: bell(RATE) };

test('every sound of the market is audible, never too loud, short, and ends in silence', () => {
  for (const [name, wave] of Object.entries(all)) {
    expect(Math.max(...wave.map(Math.abs)), name).toBeLessThanOrEqual(1);
    expect(loudness(wave), name).toBeGreaterThan(0.03);
    expect(wave.length / RATE, name).toBeLessThan(1.2);
    expect(Math.abs(wave.at(-1) ?? 1), name).toBeLessThan(0.02);
    expect(Math.abs(wave[0] ?? 1), name).toBeLessThan(0.05);
  }
});

test('a scale that leans more sounds lower', () => {
  expect(pitch(scale(RATE, 0.1))).toBeLessThan(pitch(scale(RATE, 0)) * 0.9);
  expect(scale(RATE, -0.1)).toEqual(scale(RATE, 0.1));
});

test('nothing is borrowed from the ropes, and all four are told apart', () => {
  const ropes = [creak(RATE, 5, 1), grip(RATE, 1), haul(RATE, 1), knock(RATE)];
  const market = Object.values(all);
  for (const [i, wave] of market.entries())
    for (const other of [...ropes, ...market.slice(i + 1)]) {
      const apart = Math.abs(Math.log2(pitch(wave) / pitch(other)));
      const longer = Math.abs(Math.log2(wave.length / other.length));
      expect(apart + longer).toBeGreaterThan(0.35);
    }
});
