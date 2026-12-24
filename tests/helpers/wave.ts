export const RATE = 24_000;
/** The average pitch, where loud parts count more: how fast the wave moves for its size. */
export function pitch(wave: Float32Array) {
  let [moved, size] = [0, 0];
  for (let i = 1; i < wave.length; i++) {
    moved += ((wave[i] ?? 0) - (wave[i - 1] ?? 0)) ** 2;
    size += (wave[i] ?? 0) ** 2;
  }
  return (Math.sqrt(moved / size) * RATE) / (2 * Math.PI);
}
export const loudness = (wave: Float32Array) =>
  Math.sqrt(wave.reduce((sum, s) => sum + s * s, 0) / wave.length);
