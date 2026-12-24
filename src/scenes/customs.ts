import { tone } from '../engraving/engrave';
import { makeRng } from '../nlp/rng';
import type { Room } from '../ui/room';
import { painting, shape, type View } from './harbour';
import { openStill } from './still';

/** Where the floor begins in the scene, which is drawn for a wide screen. */
const FLOOR = 470;

type Brush = CanvasRenderingContext2D;
const box = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h-${w}Z`;

/** A rack with a hole for every street, and letters in most of them. */
function paintRack(g: Brush, x: number, y: number) {
  const [cols, rows, w, h] = [6, 5, 52, 46];
  shape(g, 0.2, 110, box(x - 10, y - 10, cols * w + 14, rows * h + 14));
  shape(g, 0.8, 220, box(x - 16, y - 20, cols * w + 26, 10));
  const random = makeRng(4);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const [left, top] = [x + col * w, y + row * h];
      shape(g, 0.04, 0, box(left, top, w - 6, h - 6));
      const letters = Math.floor(random() * 4);
      for (let i = 0; i < letters; i++) {
        const [at, high] = [left + 4 + i * 11 + random() * 3, 20 + random() * 12];
        const bottom = top + h - 6;
        shape(g, i % 2 ? 0.95 : 0.7, 110, `M${at} ${bottom}l3 ${-high}h8l-3 ${high}Z`);
      }
    }
}

/** The counter of the office: a lit window behind bars, with a shelf in front of it. */
function paintCounter(g: Brush, x: number, wide: number) {
  const [top, shelf] = [96, 398];
  const middle = x + wide / 2;
  const frame = (over: number) => {
    const [l, r, t] = [x - over, x + wide + over, top - over];
    return `M${l} ${shelf}V${t + 70}Q${l} ${t} ${l + 74} ${t}H${r - 74}Q${r} ${t} ${r} ${t + 70}V${shelf}Z`;
  };
  shape(g, 0.72, 110, frame(20));
  shape(g, 0.12, 0, frame(11));
  shape(g, 0.98, 0, frame(6));
  // Shelves with folders behind the bars
  const random = makeRng(9);
  for (const y of [196, 282]) {
    for (let at = x + 22; at < x + wide - 40; at += 16 + random() * 12) {
      if (random() < 0.25) continue;
      const high = 34 + random() * 22;
      shape(g, 0.45 + random() * 0.3, 110, box(at, y - high, 12, high));
    }
    shape(g, 0.3, 0, box(x + 8, y, wide - 16, 6));
  }
  for (let at = x + 24; at < x + wide - 8; at += 30)
    shape(g, 0.05, 0, box(at, top - 4, 5, shelf - top + 2));
  shape(g, 0.05, 0, box(x - 4, 236, wide + 8, 6));
  // The gap where letters are handed through
  shape(g, 1, 0, `M${middle - 62} ${shelf}v-34q62 -30 124 0v34Z`);
  shape(g, 0.05, 0, `M${middle - 66} ${shelf}v-37q66 -32 132 0v37h-6v-33q-60 -28 -120 0v33Z`);
  shape(g, 0.92, 220, box(x - 46, shelf, wide + 92, 15));
  shape(g, 0.26, 110, box(x - 34, shelf + 15, wide + 68, FLOOR - shelf - 9));
  for (let at = x - 20; at < x + wide; at += 92) shape(g, 0.14, 0, box(at, shelf + 28, 72, 34));
}

/** A canvas sack with a string round its neck. */
function paintSack(g: Brush, x: number, size: number, light: number) {
  const [w, h] = [size, size * 1.08];
  const [y, neck] = [FLOOR + 8, FLOOR + 8 - h * 0.8];
  const middle = x + w / 2;
  shape(
    g,
    light,
    220,
    `M${x + w * 0.14} ${y}Q${x - w * 0.1} ${y - h * 0.36} ${middle - w * 0.13} ${neck}h${w * 0.26}Q${x + w * 1.1} ${y - h * 0.36} ${x + w * 0.86} ${y}Z`,
  );
  // Its folds, and its open end above the string
  for (const lean of [-0.2, 0.04, 0.22])
    shape(
      g,
      light * 0.45,
      0,
      `M${middle + lean * w * 0.4} ${neck}Q${middle + lean * w * 1.9} ${y - h * 0.4} ${middle + lean * w * 1.5} ${y - h * 0.1}Q${middle + lean * w * 1.5} ${y - h * 0.4} ${middle + lean * w * 0.4 + 4} ${neck}Z`,
    );
  shape(
    g,
    light * 0.85,
    110,
    `M${middle - w * 0.12} ${neck}l${-w * 0.09} ${-h * 0.18}q${w * 0.21} ${h * 0.07} ${w * 0.42} 0l${-w * 0.09} ${h * 0.18}Z`,
  );
  shape(g, 0.04, 0, box(middle - w * 0.15, neck - 3, w * 0.3, 7));
}

function paintLamp(g: Brush, x: number, y: number, from: number) {
  shape(g, 0.04, 0, box(x - 1.5, from, 3, y - from));
  const glow = g.createRadialGradient(x, y + 26, 10, x, y + 26, 150);
  glow.addColorStop(0, 'rgb(255 0 0 / 90%)');
  glow.addColorStop(1, 'rgb(255 0 0 / 0%)');
  g.fillStyle = glow;
  g.fillRect(x - 150, y - 124, 300, 300);
  shape(g, 0.08, 0, `M${x - 7} ${y - 6}h14l34 34h-82Z`);
  shape(g, 1, 0, `M${x - 20} ${y + 28}h40q-4 15 -20 15t-20 -15Z`);
}

/** The customs office at night, after everybody has gone home. */
function paintCustoms(v: View): HTMLCanvasElement {
  const narrow = v.far < 1;
  return painting(
    v,
    (g) => {
      // On a narrow screen the rack hangs behind the creature
      const over = narrow ? v.w / 2 - 210 : 0;
      const [left, right] = [-over, v.w - over];
      const [sky, ground] = [-v.down, v.h - v.down];
      g.translate(over, v.down);

      const wall = g.createLinearGradient(0, Math.min(sky, 0), 0, FLOOR);
      wall.addColorStop(0, tone(0.14, 0));
      wall.addColorStop(1, tone(0.46, 0));
      g.fillStyle = wall;
      g.fillRect(left, sky, right - left, FLOOR - sky);
      // Boards along the lower half of the wall
      shape(g, 0.32, 110, box(left, 346, right - left, FLOOR - 346));
      for (let x = -340; x < right; x += 44) shape(g, 0.12, 0, box(x, 354, 3, FLOOR - 354));
      shape(g, 0.78, 220, box(left, 340, right - left, 8));

      // Their light falls on the wall, so the lamps come before everything that stands there
      paintLamp(g, 424, 132, sky);
      if (!narrow) paintLamp(g, 940, 104, sky);
      paintRack(g, 58, 78);
      paintCounter(g, 486, 330);
      if (!narrow)
        for (const [x, size, light] of [
          [906, 122, 0.62],
          [1064, 134, 0.7],
          [980, 146, 0.86],
        ] as const)
          paintSack(g, x, size, light);

      const floor = g.createLinearGradient(0, FLOOR, 0, ground);
      floor.addColorStop(0, tone(0.72, 220));
      floor.addColorStop(1, tone(0.2, 220));
      g.fillStyle = floor;
      g.fillRect(left, FLOOR + 6, right - left, ground - FLOOR);
      g.fillStyle = tone(0.05, 0);
      g.fillRect(left, FLOOR + 3, right - left, 5);
    },
    'customs',
  );
}

export const openCustoms = (room: Room) => openStill(room, 'customs', paintCustoms);
