import { cover, engravePixels, heightOf } from '../engraving/engrave';
import { INKS, PAPER, rgb } from '../engraving/inks';

const W = 1200;
const H = 675;
const PITCH = 5.4;

/**
 * The sorting counter: shelves of old mail with a lamp on the left. It never moves, so it is
 * engraved once. Red holds brightness; green picks the direction of the lines.
 */
export function paintCounter(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  const tone = (light: number, lines: number) => `rgb(${(light * 255) | 0},${lines},0)`;

  const lamp = g.createRadialGradient(430, 300, 30, 430, 300, 800);
  lamp.addColorStop(0, tone(0.8, 0));
  lamp.addColorStop(1, tone(0.22, 0));
  g.fillStyle = lamp;
  g.fillRect(0, 0, W, H);

  let seed = 9;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let column = 0; column < 15; column++)
    for (let row = 0; row < 6; row++) {
      const x = 20 + column * 79;
      const y = 70 + row * 70;
      const far = Math.hypot(x - 430, y - 300) / 900;
      g.fillStyle = tone(0.22 - far * 0.15, 110);
      g.fillRect(x, y, 68, 58);
      const letters = (random() * 6) | 0;
      for (let i = 0; i < letters; i++) {
        const top = 16 + random() * 18;
        g.fillStyle = tone(Math.max(0.2, 0.85 - far + random() * 0.1), 0);
        g.fillRect(x + 5 + i * 10, y + top, 8, 58 - top);
      }
    }
  const floor = g.createLinearGradient(0, 500, 0, H);
  floor.addColorStop(0, tone(0.7, 220));
  floor.addColorStop(1, tone(0.15, 220));
  g.fillStyle = floor;
  g.fillRect(0, 500, W, H - 500);
  g.fillStyle = tone(0.04, 0);
  g.fillRect(0, 496, W, 6);

  const image = g.getImageData(0, 0, W, H);
  const px = image.data;
  const ink = rgb(INKS.counter.world);
  const paper = rgb(PAPER);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const at = (y * W + x) * 4;
      const dark = 1 - (px[at] ?? 0) / 255;
      const lines = px[at + 1] ?? 0;
      const u = lines < 60 ? y + Math.sin(x / 170) * 5 : lines < 170 ? x : y + x * 0.35;
      let k = dark > 0.93 ? 1 : cover(u, dark, PITCH);
      if (dark > 0.62) k = Math.max(k, cover((x + y) * 0.7, (dark - 0.62) * 1.7, PITCH));
      for (let c = 0; c < 3; c++)
        px[at + c] = (paper[c] ?? 0) + ((ink[c] ?? 0) - (paper[c] ?? 0)) * k;
    }
  g.putImageData(image, 0, 0);
  return canvas;
}

/** The mail bag it was found in. */
export function paintBag(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const [w, h] = [400, 230];
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  g.fill(new Path2D('M20 40C90 20 130 58 200 40C270 22 320 56 382 34L396 226L4 226Z'));
  const { data } = g.getImageData(0, 0, w, h);
  const mask = Uint8Array.from({ length: w * h }, (_, i) => data[i * 4 + 3] ?? 0);
  const ink = INKS.counter.world;
  const pixels = engravePixels(mask, heightOf(mask, w, h), w, h, { ink, pitch: 6, darker: 0.18 });
  g.putImageData(new ImageData(pixels, w, h), 0, 0);
  g.fillStyle = PAPER;
  g.fillRect(128, 104, 150, 48);
  g.fillStyle = ink;
  g.font = 'bold 25px Alegreya, Georgia, serif';
  g.textAlign = 'center';
  g.fillText('Unclaimed', 203, 136);
  return canvas;
}
