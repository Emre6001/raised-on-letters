import { INKS, PAPER, type Place, rgb } from './inks';

/**
 * Engraving: a flat shape is treated as a soft hill lit from above, and shaded with ink lines
 * that get thicker where it is darker. The lines bend with the height of the hill.
 *
 * shader.ts draws the same formula on the graphics card. This version is used for still
 * pictures, for devices without WebGL, and to test the shader.
 */

export const SLOPE = 0.12;

const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v));

/** How much of a pixel is ink, for lines `pitch` apart at position `u`, `k` (0 to 1) thick. */
export function cover(u: number, k: number, pitch: number): number {
  const phase = u / pitch;
  const distance = Math.abs(phase - Math.floor(phase) - 0.5) * 2;
  return clamp(((k - distance) * pitch) / 2 + 0.5);
}

function boxBlur(from: Float32Array, to: Float32Array, w: number, h: number, r: number) {
  const size = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = -r; x < w; x++) {
      if (x + r < w) sum += from[y * w + x + r] ?? 0;
      if (x - r - 1 >= 0) sum -= from[y * w + x - r - 1] ?? 0;
      if (x >= 0) to[y * w + x] = sum / size;
    }
  }
}

function transpose(from: Float32Array, to: Float32Array, w: number, h: number) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) to[x * h + y] = from[y * w + x] ?? 0;
}

/** The shape softened into a hill, 0 to 255. Three box blurs are close to a Gaussian one. */
export function heightOf(mask: Uint8Array, w: number, h: number, radius = 16): Uint8Array {
  let a = Float32Array.from(mask);
  let b = new Float32Array(w * h);
  const swap = () => {
    [a, b] = [b, a];
  };
  for (let axis = 0; axis < 2; axis++) {
    const [across, down] = axis ? [h, w] : [w, h];
    for (let i = 0; i < 3; i++) {
      boxBlur(a, b, across, down, radius);
      swap();
    }
    transpose(a, b, across, down);
    swap();
  }
  return Uint8Array.from(a, (v) => clamp(Math.round(v), 0, 255));
}

export type EngraveOptions = { ink: string; pitch: number; darker?: number };

export function engravePixels(
  mask: Uint8Array,
  height: Uint8Array,
  w: number,
  h: number,
  { ink, pitch, darker = 0 }: EngraveOptions,
): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(w * h * 4);
  const paper = rgb(PAPER);
  const color = rgb(ink);
  const read = (from: Uint8Array, x: number, y: number) =>
    x < 0 || y < 0 || x >= w || y >= h ? 0 : (from[y * w + x] ?? 0);
  const outside = (x: number, y: number) => read(mask, x, y) < 100;

  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (outside(x, y)) continue;
      const across = read(height, x + 5, y) - read(height, x - 5, y);
      const down = read(height, x, y + 5) - read(height, x, y - 5);
      const light = 0.64 + (-0.5 * across + 0.85 * down) / 75;
      const dark = clamp(1 - light + darker, 0.14, 0.95);
      const edge = outside(x - 2, y) || outside(x + 2, y) || outside(x, y - 2) || outside(x, y + 2);
      const lift = (read(height, x, y) / 255) * 40;
      const lines = cover(y - lift + x * SLOPE, dark, pitch);
      const cross = dark > 0.55 ? cover((x + y) * 0.7, (dark - 0.55) * 1.6, pitch) : 0;
      const k = edge ? 1 : Math.max(lines, cross);
      const at = (y * w + x) * 4;
      for (let c = 0; c < 3; c++)
        out[at + c] = (paper[c] ?? 0) + ((color[c] ?? 0) - (paper[c] ?? 0)) * k;
      out[at + 3] = 255;
    }
  return out;
}

const SCENE_PITCH = 5.4;

/** A colour for `engraveTones`: how light a place is, and which way its lines run. */
export const tone = (light: number, lines: number) => `rgb(${(light * 255) | 0},${lines},0)`;

/** Turns a picture painted with `tone` colours into printed lines. Empty places stay empty. */
export function engraveTones(canvas: HTMLCanvasElement, place: Place = 'counter') {
  const { width: w, height: h } = canvas;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  const image = g.getImageData(0, 0, w, h);
  const px = image.data;
  const ink = rgb(INKS[place].world);
  const paper = rgb(PAPER);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const at = (y * w + x) * 4;
      if ((px[at + 3] ?? 0) < 100) {
        px[at + 3] = 0;
        continue;
      }
      px[at + 3] = 255;
      const dark = 1 - (px[at] ?? 0) / 255;
      const lines = px[at + 1] ?? 0;
      const u = lines < 60 ? y + Math.sin(x / 170) * 5 : lines < 170 ? x : y + x * 0.35;
      let k = dark > 0.93 ? 1 : cover(u, dark, SCENE_PITCH);
      if (dark > 0.62) k = Math.max(k, cover((x + y) * 0.7, (dark - 0.62) * 1.7, SCENE_PITCH));
      for (let c = 0; c < 3; c++)
        px[at + c] = (paper[c] ?? 0) + ((ink[c] ?? 0) - (paper[c] ?? 0)) * k;
    }
  g.putImageData(image, 0, 0);
}
