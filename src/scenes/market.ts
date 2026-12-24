import { tone } from '../engraving/engrave';
import { makeRng } from '../nlp/rng';
import type { Room } from '../ui/room';
import { painting, shape, type View, viewOf } from './harbour';

/** Where the floor begins in the scene, which is drawn for a wide screen. */
const FLOOR = 470;

type Brush = CanvasRenderingContext2D;

/** A stall: a striped awning on two posts, and a counter with something on it. */
function paintStall(g: Brush, x: number, wide: number, goods: 'fish' | 'bread') {
  const [top, table] = [196, 402];
  for (const post of [x + 10, x + wide - 22])
    shape(g, 0.16, 110, `M${post} ${top + 30}h12V${FLOOR}h-12Z`);
  // It is lit from inside
  shape(g, 0.72, 0, `M${x + 22} ${top + 40}H${x + wide - 22}V${table}H${x + 22}Z`);
  const stripes = Math.round(wide / 38);
  const each = wide / stripes;
  for (let i = 0; i < stripes; i++) {
    const [a, b] = [x + i * each, x + (i + 1) * each];
    const lean = (at: number) => at + (x + wide / 2 - at) * 0.12;
    shape(
      g,
      i % 2 ? 0.94 : 0.2,
      i % 2 ? 0 : 110,
      `M${lean(a)} ${top - 34}H${lean(b)}L${b} ${top + 34}Q${(a + b) / 2} ${top + 62} ${a} ${top + 34}Z`,
    );
  }
  shape(g, 0.88, 220, `M${x - 8} ${table}H${x + wide + 8}V${table + 14}H${x - 8}Z`);
  shape(g, 0.24, 110, `M${x} ${table + 14}H${x + wide}V${FLOOR + 6}H${x}Z`);
  const random = makeRng(goods === 'fish' ? 3 : 8);
  for (let at = x + 26; at < x + wide - 60; at += 46 + random() * 8) {
    const y = table - 2;
    if (goods === 'fish')
      shape(
        g,
        0.32,
        0,
        `M${at} ${y - 8}Q${at + 18} ${y - 22} ${at + 34} ${y - 8}L${at + 44} ${y - 17}V${y + 1}L${at + 34} ${y - 8}Q${at + 18} ${y + 5} ${at} ${y - 8}Z`,
      );
    else
      shape(g, 0.36, 220, `M${at} ${y}Q${at + 2} ${y - 26} ${at + 20} ${y - 26}T${at + 40} ${y}Z`);
  }
}

function paintLantern(g: Brush, x: number, y: number, from: number) {
  shape(g, 0.06, 0, `M${x - 1} ${from}H${x + 1}V${y}H${x - 1}Z`);
  const glow = g.createRadialGradient(x, y + 18, 8, x, y + 18, 92);
  glow.addColorStop(0, 'rgb(255 0 0 / 85%)');
  glow.addColorStop(1, 'rgb(255 0 0 / 0%)');
  g.fillStyle = glow;
  g.fillRect(x - 92, y - 74, 184, 184);
  shape(g, 0.1, 0, `M${x - 13} ${y}L${x} ${y - 11}L${x + 13} ${y}ZM${x - 11} ${y + 36}h22v6h-22Z`);
  shape(g, 1, 0, `M${x - 10} ${y}h20v36h-20Z`);
}

/** A covered market at night. It never moves, so it is engraved once. */
function paintMarket(v: View): HTMLCanvasElement {
  const narrow = v.far < 1;
  return painting(
    v,
    (g) => {
      // On a narrow screen the first stall stands behind the creature
      const over = narrow ? v.w / 2 - 210 : 0;
      const [left, right] = [-over, v.w - over];
      const [sky, ground] = [-v.down, v.h - v.down];
      g.translate(over, v.down);

      const wall = g.createLinearGradient(0, Math.min(sky, 0), 0, FLOOR);
      wall.addColorStop(0, tone(0.1, 0));
      wall.addColorStop(1, tone(0.4, 0));
      g.fillStyle = wall;
      g.fillRect(left, sky, right - left, FLOOR - sky);
      // Tall windows with the night behind them
      for (let x = -340; x < right; x += 170)
        shape(g, 0.5, 110, `M${x + 34} ${FLOOR - 60}V150a51 58 0 0 1 102 0V${FLOOR - 60}Z`);
      for (let x = -340; x < right; x += 170)
        shape(g, 0.16, 0, `M${x + 82} 92h6V${FLOOR - 60}h-6ZM${x + 34} 226h102v6h-102Z`);

      paintStall(g, 70, 280, 'fish');
      if (!narrow) paintStall(g, 860, 300, 'bread');
      // Crates that nobody has collected
      for (const [x, y, size] of [
        [560, 402, 68],
        [634, 402, 68],
        [592, 342, 60],
      ] as const) {
        shape(g, 0.5, 220, `M${x} ${y}h${size}v${size}h-${size}Z`);
        shape(
          g,
          0.14,
          0,
          `M${x} ${y}h${size}v5h-${size}ZM${x} ${y + size - 5}h${size}v5h-${size}Z`,
        );
        shape(g, 0.14, 0, `M${x} ${y}h5v${size}h-5ZM${x + size - 5} ${y}h5v${size}h-5Z`);
      }
      for (const x of [400, 780]) paintLantern(g, x, 150, sky);

      const floor = g.createLinearGradient(0, FLOOR, 0, ground);
      floor.addColorStop(0, tone(0.74, 220));
      floor.addColorStop(1, tone(0.2, 220));
      g.fillStyle = floor;
      g.fillRect(left, FLOOR, right - left, ground - FLOOR);
      g.fillStyle = tone(0.05, 0);
      g.fillRect(left, FLOOR - 3, right - left, 6);
    },
    'market',
  );
}

/** The market, painted again when the page gets another width. */
export function openMarket(room: Room) {
  let width = innerWidth;
  const paint = () => room.goTo('market', paintMarket(viewOf(room.corner)));
  let later = 0;
  const resized = () => {
    clearTimeout(later);
    later = window.setTimeout(() => {
      // The address bar of a phone changes the height all the time
      if (width === innerWidth) return;
      width = innerWidth;
      paint();
    }, 150);
  };
  addEventListener('resize', resized);
  paint();
  return {
    destroy() {
      clearTimeout(later);
      removeEventListener('resize', resized);
    },
  };
}
export type Market = ReturnType<typeof openMarket>;
