import { engraveTones, tone } from '../engraving/engrave';
import { INKS, PAPER, type Place } from '../engraving/inks';
import { makeRng } from '../nlp/rng';
import { isCalm } from '../ui/motion';
import type { Room } from '../ui/room';

/** The scene is drawn for a wide screen. Its sea begins here. */
const SHORE = 408;
/** Top and bottom of the planks. */
const PLANKS = [498, 590] as const;
const INK = INKS.harbour.world;
/** On a narrow screen a page pixel is this many pixels of the scene. */
const NARROW = 1.6;

/**
 * How the scene fits the page. On a narrow screen it is as tall as the page and moves up or down
 * until the pier is under the creature.
 */
export type View = {
  w: number;
  h: number;
  down: number;
  /** How far the pier is moved to the right. */
  pier: number;
  /** The size of the lighthouse, which always stands on the right. */
  far: number;
};
export function viewOf(corner: HTMLElement): View {
  if (innerWidth > 800) return { w: 1200, h: 675, down: 0, pier: 0, far: 1 };
  const [w, h] = [Math.round(innerWidth * NARROW), Math.round(innerHeight * NARROW)];
  const feet = (corner.getBoundingClientRect().bottom + scrollY) * NARROW;
  return { w, h, down: Math.round(feet - 548), pier: Math.round(w / 2 - 330), far: 0.5 };
}

export function painting(
  v: View,
  paint: (g: CanvasRenderingContext2D) => void,
  place: Place = 'harbour',
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = v.w;
  canvas.height = v.h;
  paint(canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D);
  engraveTones(canvas, place);
  return canvas;
}
export const shape = (g: CanvasRenderingContext2D, light: number, lines: number, path: string) => {
  g.fillStyle = tone(light, lines);
  g.fill(new Path2D(path));
};

/** Night sky, a lighthouse and the town. It never moves, so it is engraved once. */
function paintHarbour(v: View): HTMLCanvasElement {
  return painting(v, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, SHORE + v.down);
    sky.addColorStop(0, tone(0.14, 0));
    sky.addColorStop(1, tone(0.66, 0));
    g.fillStyle = sky;
    g.fillRect(0, 0, v.w, v.h);
    const k = v.far;
    g.setTransform(k, 0, 0, k, v.w - 1200 * k, SHORE + v.down - SHORE * k);
    // The beam, the headland, the lighthouse on it
    const beam = g.createLinearGradient(1010, 0, 0, 0);
    // It fades into the sky, whatever the sky is there
    beam.addColorStop(0, 'rgb(255 0 0)');
    beam.addColorStop(1, 'rgb(255 0 0 / 0)');
    g.fillStyle = beam;
    g.fill(new Path2D('M1010 126L-1010 -126V210L1010 142Z'));
    shape(g, 0.26, 220, 'M720 408C800 372 860 340 960 330C1060 322 1130 340 1200 352V430H720Z');
    shape(g, 0.8, 110, 'M984 336L996 156H1036L1048 336Z');
    shape(g, 0.2, 0, 'M992 216H1040L1042 256H990Z');
    shape(g, 0.12, 110, 'M990 156H1042V146H990ZM994 118L1016 98L1038 118Z');
    shape(g, 1, 0, 'M998 118H1034V146H998Z');
    // The town across the water
    g.setTransform(1, 0, 0, 1, 0, v.down);
    const random = makeRng(4);
    for (let x = 60; x < v.w - 400 * k - (k < 1 ? 0 : 100); x += 38 + random() * 22) {
      const tall = 26 + random() * 46;
      const wide = 34 + random() * 26;
      const y = 410 - tall;
      shape(g, 0.24, 110, `M${x} 412V${y}L${x + wide / 2} ${y - 18}L${x + wide} ${y}V412Z`);
      if (random() < 0.55) shape(g, 1, 0, `M${x + 9} ${y + 10}h8v10h-8z`);
    }
  });
}

/** The planks the creature stands on. The sea moves behind it. */
function paintPier(v: View): HTMLCanvasElement {
  return painting(v, (g) => {
    g.translate(v.pier, v.down);
    const deep = v.far < 1 ? 640 : 675;
    for (const x of [60, 210, 360, 500]) shape(g, 0.22, 110, `M${x} 560H${x + 26}V${deep}H${x}Z`);
    shape(g, 0.72, 220, 'M-700 498H470L560 590H-700Z');
    shape(g, 0.2, 0, 'M-700 590H560V606H-700Z');
    for (const y of [519, 542, 566]) shape(g, 0.05, 0, `M-700 ${y}H${470 + (y - 498)}v3H-700Z`);
    shape(g, 0.3, 110, 'M430 440H458V512H430ZM424 434H464V446H424Z');
  });
}

/** The sea at a moment. `storm` goes from 0 to 1. */
function paintWaves(g: CanvasRenderingContext2D, v: View, t: number, storm: number) {
  const { w, h } = v;
  const shore = SHORE + v.down;
  g.fillStyle = INK;
  g.fillRect(0, shore, w, h - shore);
  g.strokeStyle = PAPER;
  const rows = 24;
  for (let row = 0; row < rows; row++) {
    const near = row / rows;
    const y = shore + 5 + near ** 1.25 * (h - shore);
    const high = (1.5 + near * 6) * (1 + storm * 3.2);
    const long = 46 + near * 120;
    // Lines swell on the side of a wave that faces the light
    for (const [part, width] of [
      [0, 1 + near * 1.2],
      [1, 1.8 + near * 3.2],
    ] as const) {
      g.lineWidth = width;
      g.beginPath();
      for (let x = 0; x <= w; x += 12) {
        const phase = x / long + t * (0.7 + near * 0.5) + row * 1.9;
        const wave = Math.sin(phase) + 0.45 * Math.sin(phase * 2.3 + t);
        if (part && Math.cos(phase) < 0.35) {
          g.moveTo(x + 12, y + wave * high);
          continue;
        }
        if (x) g.lineTo(x, y + wave * high);
        else g.moveTo(x, y + wave * high);
      }
      g.stroke();
    }
  }
}

/** The whole harbour as one still picture. */
export function harbourPicture(v: View): HTMLCanvasElement {
  const picture = paintHarbour(v);
  const g = picture.getContext('2d') as CanvasRenderingContext2D;
  g.resetTransform();
  paintWaves(g, v, 0, 0);
  g.drawImage(paintPier(v), 0, 0);
  return picture;
}

/** The harbour: a still picture, and a sea that always moves. In a storm the waves grow and it rains. */
export function openHarbour(room: Room) {
  const canvas = document.createElement('canvas');
  canvas.className = 'sea';
  canvas.setAttribute('aria-hidden', 'true');
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  let v: View;
  let pier: HTMLCanvasElement;
  let strength = 0;
  let shown = 0;
  let step = 0;

  function draw() {
    const calm = isCalm();
    shown = calm ? strength : shown + (strength - shown) * 0.12;
    const t = calm ? 0 : step / 12;
    const { w, h } = v;
    g.clearRect(0, 0, w, h);
    paintWaves(g, v, t, shown);
    if (shown > 0.03) {
      const random = makeRng(calm ? 1 : step);
      g.lineWidth = 1.8;
      g.beginPath();
      for (let i = 0; i < shown * 260; i++) {
        const [x, y] = [random() * (w + 200), random() * h];
        const long = 14 + random() * 26 + shown * 16;
        g.moveTo(x, y);
        g.lineTo(x - long * (0.25 + shown * 0.5), y + long);
      }
      g.stroke();
    }
    g.drawImage(pier, 0, 0);
  }
  let width = 0;
  /** Paints everything for the size of the page. */
  function fitPage() {
    // The address bar of a phone changes the height all the time
    if (width === innerWidth) return;
    width = innerWidth;
    v = viewOf(room.corner);
    canvas.width = v.w;
    canvas.height = v.h;
    pier = paintPier(v);
    room.goTo('harbour', paintHarbour(v));
    room.root.querySelector('.backdrop')?.after(canvas);
    // Where the planks are on the page, for the tests
    const scale = Math.max(innerWidth / v.w, innerHeight / v.h);
    const cut = (innerHeight - v.h * scale) / 2;
    canvas.dataset.top = String((PLANKS[0] + v.down) * scale + cut);
    canvas.dataset.bottom = String((PLANKS[1] + v.down) * scale + cut);
    draw();
  }
  let later = 0;
  const resized = () => {
    clearTimeout(later);
    later = window.setTimeout(fitPage, 150);
  };
  addEventListener('resize', resized);
  fitPage();
  const timer = setInterval(() => {
    if (document.hidden) return;
    step++;
    if (!isCalm() || Math.abs(shown - strength) > 0.001) draw();
  }, 1000 / 12);

  return {
    /** From 0, a quiet night, to 1. */
    storm(next: number) {
      strength = next;
    },
    destroy() {
      clearInterval(timer);
      clearTimeout(later);
      removeEventListener('resize', resized);
      canvas.remove();
    },
  };
}
export type Sea = ReturnType<typeof openHarbour>;
