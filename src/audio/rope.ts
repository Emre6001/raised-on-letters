import { makeRng } from '../nlp/rng';

/*
 * What a rope sounds like. Its fibres hold and let go again many times, so a creak is a row of
 * small uneven ticks, and a rope that runs over an edge ripples with its strands.
 */

type Rng = () => number;

/** Something small that rings when it is hit: pitch, how long it rings (s) and its share. */
type Ring = readonly [pitch: number, seconds: number, share: number];

function hit(
  wave: Float32Array,
  rate: number,
  at: number,
  strength: number,
  rings: readonly Ring[],
) {
  const from = Math.floor(at * rate);
  for (const [pitch, seconds, share] of rings) {
    const length = Math.min(wave.length - from, Math.floor(seconds * 7 * rate));
    for (let i = 0; i < length; i++) {
      const t = i / rate;
      const value = Math.sin(2 * Math.PI * pitch * t) * Math.exp(-t / seconds);
      wave[from + i] = (wave[from + i] ?? 0) + value * strength * share;
    }
  }
}

/** Rough noise without its highs. `shape` is its loudness, from 0 at the start to 1 at the end. */
function rub(
  wave: Float32Array,
  rate: number,
  rng: Rng,
  cut: number,
  shape: (x: number) => number,
) {
  const soft = 1 - Math.exp((-2 * Math.PI * cut) / rate);
  const deep = 1 - Math.exp((-2 * Math.PI * cut * 0.25) / rate);
  let [a, b, low] = [0, 0, 0];
  for (let i = 0; i < wave.length; i++) {
    a += (rng() * 2 - 1 - a) * soft;
    b += (a - b) * soft;
    low += (b - low) * deep;
    wave[i] = (wave[i] ?? 0) + (b - low) * shape(i / wave.length);
  }
}

/** As loud as `peak`, and without a click at its end. */
function finish(wave: Float32Array, rate: number, peak: number) {
  let top = 0;
  for (const s of wave) top = Math.max(top, Math.abs(s));
  const tail = Math.min(wave.length, rate * 0.03);
  for (let i = 0; i < wave.length; i++)
    wave[i] = (((wave[i] ?? 0) * peak) / top) * Math.min(1, (wave.length - 1 - i) / tail);
  return wave;
}

const empty = (rate: number, seconds: number) => new Float32Array(Math.floor(rate * seconds));
const swell = (x: number) => Math.sin(Math.PI * x);

/** A rope pulled tight. The thicker it is, the lower and slower it creaks. */
export function creak(rate: number, thick: number, seed: number): Float32Array {
  const rng = makeRng(seed);
  const wave = empty(rate, 0.62);
  const base = 430 - Math.min(thick, 9) * 28;
  let at = 0.015;
  while (at < 0.47) {
    const tension = at / 0.47;
    // The pitch wanders a little, but it never climbs
    const pitch = base * (0.94 + rng() * 0.12);
    hit(wave, rate, at, (0.45 + rng() * 0.55) * (0.5 + tension * 0.5), [
      [pitch, 0.013, 1],
      [pitch * 2.32, 0.007, 0.5],
      [pitch * 4.1, 0.003, 0.22],
    ]);
    at += (0.052 - tension * 0.022 + thick * 0.001) * (0.5 + rng());
  }
  rub(wave, rate, rng, base * 1.8, (x) => swell(x) * 0.7);
  return finish(wave, rate, 0.8);
}

/** A hand that takes hold of a rope: a short rub, and the grip. */
export function grip(rate: number, seed: number): Float32Array {
  const rng = makeRng(seed);
  const wave = empty(rate, 0.2);
  rub(wave, rate, rng, 620, (x) => swell(Math.min(1, x * 1.5)) * (0.6 + 0.4 * Math.sin(x * 48)));
  hit(wave, rate, 0.07, 0.16, [[150, 0.018, 1]]);
  return finish(wave, rate, 0.7);
}

/** A rope hauled in over the edge of the pier: its strands ripple, and it slows down. */
export function haul(rate: number, seed: number): Float32Array {
  const rng = makeRng(seed);
  const wave = empty(rate, 0.66);
  const strands = (x: number) => (0.5 + 0.5 * Math.sin(2 * Math.PI * (30 * x - 9 * x * x))) ** 2;
  rub(wave, rate, rng, 800, (x) => swell(x) ** 0.6 * (0.22 + 0.78 * strands(x)));
  return finish(wave, rate, 0.75);
}

/** Wood that comes to rest on wood. */
export function knock(rate: number): Float32Array {
  const wave = empty(rate, 0.2);
  hit(wave, rate, 0.002, 1, [
    [178, 0.026, 1],
    [412, 0.014, 0.55],
    [905, 0.005, 0.25],
  ]);
  return finish(wave, rate, 0.85);
}
