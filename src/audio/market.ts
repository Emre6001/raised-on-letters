import { makeRng } from '../nlp/rng';
import { empty, finish, hit, rub, swell } from './struck';

/* What the market sounds like: a wooden shelf, slips of paper, brass scales and a small bell. */

/** A word set down on a shelf: a hollow board, and the small jump after it. */
export function board(rate: number): Float32Array {
  const wave = empty(rate, 0.34);
  for (const [at, strength] of [
    [0.004, 1],
    [0.085, 0.35],
  ] as const)
    hit(wave, rate, at, strength, [
      [236, 0.034, 1],
      [402, 0.02, 0.55],
      [905, 0.007, 0.3],
    ]);
  return finish(wave, rate, 0.8);
}

/** One dry slip of paper that is picked up. */
export function leaf(rate: number, seed: number): Float32Array {
  const rng = makeRng(seed);
  const wave = empty(rate, 0.15);
  const flutter = (x: number) => 0.45 + 0.55 * Math.abs(Math.sin(x * 21));
  rub(wave, rate, rng, 5200, (x) => swell(x) ** 0.8 * flutter(x));
  return finish(wave, rate, 0.6);
}

/** A brass scale that settles. The more it leans, the lower it rings. */
export function scale(rate: number, lean: number): Float32Array {
  const wave = empty(rate, 0.7);
  const pitch = 1760 - Math.min(Math.abs(lean), 0.12) * 5200;
  [0.004, 0.13, 0.235, 0.32].forEach((at, i) => {
    hit(wave, rate, at, 0.55 ** i, [
      [pitch, 0.06, 1],
      [pitch * 2.76, 0.025, 0.35],
    ]);
  });
  return finish(wave, rate, 0.7);
}

/** A small bell on a counter, for a word of the old letter. */
export function bell(rate: number): Float32Array {
  const wave = empty(rate, 1.15);
  for (const [at, pitch] of [
    [0.004, 1568],
    [0.17, 2093],
  ] as const)
    hit(wave, rate, at, 1, [
      [pitch, 0.24, 1],
      [pitch * 2.01, 0.13, 0.32],
      [pitch * 2.98, 0.06, 0.16],
    ]);
  return finish(wave, rate, 0.75);
}
