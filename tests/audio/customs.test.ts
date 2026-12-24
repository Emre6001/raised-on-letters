import { expect, test } from 'vitest';
import * as customs from '../../src/audio/customs';
import { bell, board, leaf, scale } from '../../src/audio/market';
import { creak, grip, haul, knock } from '../../src/audio/rope';
import { loudness, pitch, RATE } from '../helpers/wave';

const all = Object.entries(customs).map(([name, make]) => [name, make(RATE, 1)] as const);

test('every sound of the customs office is audible, never too loud, short, and ends in silence', () => {
  expect(all.map(([name]) => name).sort()).toEqual(
    ['drawer', 'ember', 'mark', 'pair', 'sack', 'ticks', 'tray', 'twine'].sort(),
  );
  for (const [name, wave] of all) {
    expect(Math.max(...wave.map(Math.abs)), name).toBeLessThanOrEqual(1);
    expect(loudness(wave), name).toBeGreaterThan(0.03);
    expect(wave.length / RATE, name).toBeLessThan(1.2);
    expect(Math.abs(wave.at(-1) ?? 1), name).toBeLessThan(0.02);
    expect(Math.abs(wave[0] ?? 1), name).toBeLessThan(0.05);
  }
});

test('a sack is heavier than an envelope', () => {
  expect(pitch(customs.sack(RATE, 1))).toBeLessThan(pitch(customs.tray(RATE, 1)) * 0.6);
});

test('nothing is borrowed from the ropes or the market, and all eight are told apart', () => {
  const others = Object.entries({
    creak: creak(RATE, 5, 1),
    grip: grip(RATE, 1),
    haul: haul(RATE, 1),
    knock: knock(RATE),
    board: board(RATE),
    leaf: leaf(RATE, 1),
    scale: scale(RATE, 0.1),
    bell: bell(RATE),
  });
  for (const [i, [name, wave]] of all.entries())
    for (const [other, that] of [...others, ...all.slice(i + 1)]) {
      const apart = Math.abs(Math.log2(pitch(wave) / pitch(that)));
      const longer = Math.abs(Math.log2(wave.length / that.length));
      expect(apart + longer, `${name}, ${other}`).toBeGreaterThan(0.35);
    }
});
