/* What sounds that are worked out sample by sample are made of: hits that ring, and rubbing. */

type Rng = () => number;

/** Something small that rings when it is hit: pitch, how long it rings (s) and its share. */
type Ring = readonly [pitch: number, seconds: number, share: number];

export function hit(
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
export function rub(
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
export function finish(wave: Float32Array, rate: number, peak: number) {
  let top = 0;
  for (const s of wave) top = Math.max(top, Math.abs(s));
  const tail = Math.min(wave.length, rate * 0.03);
  for (let i = 0; i < wave.length; i++)
    wave[i] = (((wave[i] ?? 0) * peak) / top) * Math.min(1, (wave.length - 1 - i) / tail);
  return wave;
}

export const empty = (rate: number, seconds: number) =>
  new Float32Array(Math.floor(rate * seconds));
export const swell = (x: number) => Math.sin(Math.PI * x);
