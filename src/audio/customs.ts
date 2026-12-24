import { makeRng } from '../nlp/rng';
import { empty, finish, hit, rub, swell } from './struck';

/* What the customs office sounds like: wooden trays, canvas sacks, a stamp, a pen and string. */

/** An envelope falls into a wooden tray: the flat of the paper, then the box under it. */
export function tray(rate: number, seed: number): Float32Array {
  const wave = empty(rate, 0.26);
  rub(wave, rate, makeRng(seed), 2600, (x) => (x < 0.02 ? x / 0.02 : Math.exp(-(x - 0.02) * 16)));
  finish(wave, rate, 0.55);
  hit(wave, rate, 0.012, 0.6, [
    [312, 0.03, 1],
    [655, 0.014, 0.4],
  ]);
  return finish(wave, rate, 0.75);
}

/** A canvas sack that is set down and settles. */
export function sack(rate: number, seed: number): Float32Array {
  const wave = empty(rate, 0.6);
  rub(wave, rate, makeRng(seed), 700, (x) => Math.min(1, x / 0.06) * Math.exp(-x * 5));
  finish(wave, rate, 0.4);
  hit(wave, rate, 0.03, 1, [
    [74, 0.085, 1],
    [128, 0.045, 0.45],
  ]);
  return finish(wave, rate, 0.9);
}

/** A rubber stamp: the thump on the desk, and the ink that lets go of the paper. */
export function mark(rate: number, seed: number): Float32Array {
  const wave = empty(rate, 0.19);
  rub(wave, rate, makeRng(seed), 3000, (x) => (x > 0.45 ? swell((x - 0.45) / 0.55) : 0));
  finish(wave, rate, 0.13);
  hit(wave, rate, 0.004, 1, [
    [148, 0.024, 1],
    [390, 0.009, 0.4],
  ]);
  return finish(wave, rate, 0.9);
}

/** A pen that ticks its way down a list. */
export function ticks(rate: number, seed: number): Float32Array {
  const rng = makeRng(seed);
  const wave = empty(rate, 1.1);
  for (let at = 0.01; at < 0.98; at += 0.075 + rng() * 0.035)
    for (const [late, strength] of [
      [0, 0.5],
      [0.021, 1],
    ] as const)
      hit(wave, rate, at + late, strength * (0.6 + rng() * 0.4), [
        [2350 + rng() * 500, 0.0035, 1],
        [4300 + rng() * 700, 0.002, 0.6],
      ]);
  return finish(wave, rate, 0.7);
}

/** Two sheets are laid on each other and pushed straight. */
export function pair(rate: number, seed: number): Float32Array {
  const wave = empty(rate, 0.42);
  const strokes = (x: number) => (x < 0.45 ? swell(x / 0.45) * 0.6 : 0) + swell(x) ** 6;
  rub(wave, rate, makeRng(seed), 3400, strokes);
  hit(wave, rate, 0.33, 0.12, [[540, 0.012, 1]]);
  return finish(wave, rate, 0.6);
}

/** String pulled tight: it rubs faster and faster, and the knot snaps shut. */
export function twine(rate: number, seed: number): Float32Array {
  const rng = makeRng(seed);
  const wave = empty(rate, 0.78);
  for (let at = 0.02, step = 0; at < 0.56; step++) {
    hit(wave, rate, at, 0.25 + rng() * 0.3, [
      [980 + step * 26, 0.004, 1],
      [2140 + step * 40, 0.002, 0.5],
    ]);
    at += 0.032 * 0.955 ** step + 0.006;
  }
  hit(wave, rate, 0.6, 1.2, [
    [523, 0.045, 1],
    [1046, 0.022, 0.5],
    [1590, 0.012, 0.3],
  ]);
  return finish(wave, rate, 0.75);
}

/** A wooden drawer: it runs on its rails and stops. */
export function drawer(rate: number, seed: number): Float32Array {
  const rng = makeRng(seed);
  const wave = empty(rate, 0.95);
  rub(wave, rate, rng, 1100, (x) => (x < 0.7 ? swell(x / 0.7) ** 0.6 : 0));
  finish(wave, rate, 0.45);
  for (let at = 0.05; at < 0.6; at += 0.03 + rng() * 0.05)
    hit(wave, rate, at, 0.1 + rng() * 0.12, [[260 + rng() * 60, 0.009, 1]]);
  hit(wave, rate, 0.68, 1, [
    [165, 0.05, 1],
    [287, 0.028, 0.6],
  ]);
  return finish(wave, rate, 0.85);
}

/** Paper that catches fire: a soft breath, and sparks. */
export function ember(rate: number, seed: number): Float32Array {
  const rng = makeRng(seed);
  const wave = empty(rate, 1.18);
  rub(wave, rate, rng, 900, (x) => Math.min(1, x / 0.3) * (1 - x));
  finish(wave, rate, 0.3);
  for (let at = 0.12; at < 1.05; at += 0.012 + rng() ** 2 * 0.13)
    hit(wave, rate, at, 0.15 + rng() ** 3 * 0.85, [[900 + rng() * 2400, 0.0022, 1]]);
  return finish(wave, rate, 0.7);
}
