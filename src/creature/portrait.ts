import { engravePixels, heightOf } from '../engraving/engrave';
import { PAPER } from '../engraving/inks';
import type { FigureShape } from '../engraving/stage';

/** A still picture of a creature, for buttons and stamps. */
export function portrait(shape: FigureShape, ink: string, pose = 0, pitch = 9): HTMLCanvasElement {
  const { size } = shape;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  const mask = (shape.masks[pose] ?? shape.masks[0]) as Uint8Array;
  const pixels = engravePixels(mask, heightOf(mask, size, size), size, size, { ink, pitch });
  g.putImageData(new ImageData(pixels, size, size), 0, 0);
  const dot = (x: number, y: number, r: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };
  const r = shape.eyeSize ?? 13;
  for (const [x, y] of [shape.eye, ...(shape.otherEyes ?? [])]) {
    dot(x, y, r, PAPER);
    dot(x, y, r * 0.55, '#4A0D1B');
  }
  return canvas;
}
