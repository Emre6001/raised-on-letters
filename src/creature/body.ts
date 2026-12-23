import type { FigureShape } from '../engraving/stage';

/**
 * Turns a line drawing into a body. The lines are widened to close small gaps, the paper around
 * the drawing is flooded, and everything the flood cannot reach becomes the creature.
 */

export type Stroke = [number, number][];

const LINE = 9;
/** How far lines are widened on each side: gaps up to about twice this close by themselves. */
const BRIDGE = 6;
const SMALLEST = 40;
const FAR = 1e4;

/** Distance to the nearest line, but only up to `reach`; further away stays FAR. */
function distanceToLines(strokes: readonly Stroke[], n: number, reach: number): Float32Array {
  const squared = new Float32Array(n * n).fill(FAR * FAR);
  const clamp = (v: number) => Math.max(0, Math.min(n - 1, v));
  for (const stroke of strokes)
    for (let i = 0; i < stroke.length; i++) {
      const [x0, y0] = stroke[i] as [number, number];
      const [x1, y1] = stroke[i + 1] ?? [x0, y0];
      if (i && i === stroke.length - 1) break;
      const [dx, dy] = [x1 - x0, y1 - y0];
      const length2 = dx * dx + dy * dy;
      const top = clamp(Math.floor(Math.min(y0, y1) - reach));
      const bottom = clamp(Math.ceil(Math.max(y0, y1) + reach));
      const slack = reach * Math.sqrt(1 + (dy ? (dx / dy) ** 2 : 0));
      for (let y = top; y <= bottom; y++) {
        // Only the part of the row that can be near this line
        let left = Math.min(x0, x1) - reach;
        let right = Math.max(x0, x1) + reach;
        if (dy) {
          const middle = x0 + ((y - y0) * dx) / dy;
          left = Math.max(left, middle - slack);
          right = Math.min(right, middle + slack);
        }
        const last = clamp(Math.ceil(right));
        const along = (y - y0) * dy;
        for (let x = clamp(Math.floor(left)), at = y * n + x; x <= last; x++, at++) {
          const t = length2 ? Math.max(0, Math.min(1, ((x - x0) * dx + along) / length2)) : 0;
          const gx = x - x0 - t * dx;
          const gy = y - y0 - t * dy;
          const d = gx * gx + gy * gy;
          if (d < (squared[at] as number)) squared[at] = d;
        }
      }
    }
  return squared.map(Math.sqrt);
}

/** Marks everything that can be reached from the border without crossing a wall. */
function floodFromBorder(wall: (at: number) => boolean, n: number): Uint8Array {
  const outside = new Uint8Array(n * n);
  const stack: number[] = [];
  const visit = (at: number) => {
    if (outside[at] || wall(at)) return;
    outside[at] = 1;
    stack.push(at);
  };
  for (let i = 0; i < n; i++)
    for (const at of [i, n * (n - 1) + i, i * n, i * n + n - 1]) visit(at);
  for (let at = stack.pop(); at !== undefined; at = stack.pop()) {
    const x = at % n;
    if (x) visit(at - 1);
    if (x < n - 1) visit(at + 1);
    if (at >= n) visit(at - n);
    if (at < n * (n - 1)) visit(at + n);
  }
  return outside;
}

/** How far each pixel is from the marked ones, close enough for a 7 px rule. */
function distanceFrom(marked: Uint8Array, n: number): Float32Array {
  const d = Float32Array.from(marked, (m) => (m ? 0 : FAR));
  const step = (at: number, from: number, cost: number) => {
    const v = (d[from] ?? FAR) + cost;
    if (v < (d[at] ?? FAR)) d[at] = v;
  };
  const D = Math.SQRT2;
  for (let y = 1; y < n - 1; y++)
    for (let x = 1; x < n - 1; x++) {
      const at = y * n + x;
      step(at, at - 1, 1);
      step(at, at - n, 1);
      step(at, at - n - 1, D);
      step(at, at - n + 1, D);
    }
  for (let y = n - 2; y > 0; y--)
    for (let x = n - 2; x > 0; x--) {
      const at = y * n + x;
      step(at, at + 1, 1);
      step(at, at + n, 1);
      step(at, at + n + 1, D);
      step(at, at + n - 1, D);
    }
  return d;
}

type Run = { from: number; to: number };
function runsIn(mask: Uint8Array, n: number, y: number): Run[] {
  const runs: Run[] = [];
  let from = -1;
  for (let x = 0; x <= n; x++) {
    const on = x < n && (mask[y * n + x] ?? 0) > 127;
    if (on && from < 0) from = x;
    if (!on && from >= 0) {
      runs.push({ from, to: x - 1 });
      from = -1;
    }
  }
  return runs;
}

/** A wide spot about a third of the way down, nearer to its left side. */
function eyeFor(mask: Uint8Array, n: number, top: number, bottom: number): [number, number] {
  const wanted = top + (bottom - top) * 0.35;
  let best = Number.NEGATIVE_INFINITY;
  let eye: [number, number] = [n / 2, top];
  for (let y = top; y <= top + (bottom - top) * 0.5; y++)
    for (const { from, to } of runsIn(mask, n, y)) {
      const score = to - from + 1 - Math.abs(y - wanted) * 0.5;
      if (score > best) {
        best = score;
        eye = [Math.round(from + (to - from) * 0.35), y];
      }
    }
  return eye;
}

/** The edge of the body a little below the eye, on the side the eye is nearer to. */
export function mouthFor(mask: Uint8Array, n: number, eye: [number, number]): [number, number] {
  const near = (y: number) => {
    const away = (r: Run) => Math.max(r.from - eye[0], eye[0] - r.to, 0);
    return runsIn(mask, n, y).sort((a, b) => away(a) - away(b))[0];
  };
  const row = Math.max(0, Math.min(n - 1, Math.round(eye[1])));
  const atEye = near(row);
  if (!atEye) return eye;
  const left = eye[0] - atEye.from <= atEye.to - eye[0];
  for (let y = Math.min(n - 1, row + 32); y > row; y--) {
    const run = near(y);
    if (run && run.from <= eye[0] && run.to >= eye[0]) return [left ? run.from : run.to, y];
  }
  return [left ? atEye.from : atEye.to, row];
}

export function buildShape(strokes: readonly Stroke[], size = 480): FigureShape {
  const lines = strokes.filter((s) => s.length);
  if (!lines.length) throw new RangeError('A creature needs at least one line');

  const points = lines.flat();
  const spread = (i: 0 | 1) => {
    const values = points.map((p) => p[i]);
    return values.reduce((a, b) => Math.max(a, b)) - values.reduce((a, b) => Math.min(a, b));
  };
  // A dot or a tiny mark gets a thicker line, or there would be nothing to see
  const thick = Math.max(spread(0), spread(1)) + LINE < SMALLEST ? SMALLEST + 4 : LINE;

  const n = size;
  const half = thick / 2;
  const line = distanceToLines(lines, n, half + BRIDGE + 1);
  const outside = floodFromBorder((at) => (line[at] ?? FAR) <= half + BRIDGE, n);
  const depth = distanceFrom(outside, n);

  const mask = new Uint8Array(n * n);
  let top = n;
  let bottom = 0;
  for (let at = 0; at < mask.length; at++) {
    const inside = (depth[at] ?? 0) > BRIDGE + 1;
    const ink = Math.max(0, Math.min(1, half + 0.5 - (line[at] ?? FAR)));
    mask[at] = inside ? 255 : Math.round(ink * 255);
    if ((mask[at] ?? 0) > 127) {
      const y = Math.floor(at / n);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  const eye = eyeFor(mask, n, top, bottom);
  const biggest = Math.max(spread(0), spread(1)) + thick;
  const eyeSize = Math.max(5, Math.min(13, (biggest / 330) * 13));
  return { masks: [mask], size, eye, eyeSize, mouth: mouthFor(mask, n, eye), feet: bottom };
}
