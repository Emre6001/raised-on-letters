import { portrait } from '../../creature/portrait';
import { stranger } from '../../creature/readymade/stranger';
import { engraveTones, tone } from '../../engraving/engrave';
import { INKS, PAPER } from '../../engraving/inks';
import { makeRng } from '../../nlp/rng';
import { paintBag, paintCounter } from '../counter';

export const W = 1200;
export const H = 675;
/** Everything that matters stays this close to the middle, because phones cut off the sides. */
const MID = W / 2;
const INK = INKS.counter.world;
const RED = INKS.counter.creature;

type G = CanvasRenderingContext2D;
/** Draws one scene. `p` runs from 0 to 1, `t` counts seconds. */
type Scene = (g: G, p: number, t: number) => void;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
/** How far something has come that starts and stops within a scene. */
const between = (p: number, from: number, to: number) => clamp((p - from) / (to - from));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

function canvasOf(w: number, h: number, paint: (g: G) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d', { willReadFrequently: true }) as G);
  return canvas;
}

function paintOffice(): HTMLCanvasElement {
  const canvas = canvasOf(W, H, (g) => {
    const box = (light: number, lines: number, x: number, y: number, w: number, h: number) => {
      g.fillStyle = tone(light, lines);
      g.fillRect(x, y, w, h);
    };
    const shape = (light: number, lines: number, path: string) => {
      g.fillStyle = tone(light, lines);
      g.fill(new Path2D(path));
    };
    const sky = g.createLinearGradient(0, 0, 0, 520);
    sky.addColorStop(0, tone(0.1, 0));
    sky.addColorStop(1, tone(0.42, 0));
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    // Hills, then the ground with light from the door on it
    shape(0.2, 0, 'M0 440C180 360 330 410 470 380C700 340 960 420 1200 350V560H0Z');
    box(0.3, 220, 0, 515, W, 160);
    shape(0.9, 220, 'M556 515H644L760 675H440Z');
    // The house
    box(0.5, 0, 390, 255, 420, 262);
    shape(0.16, 110, 'M350 262L432 150H768L850 262Z');
    box(0.24, 110, 700, 105, 44, 90);
    box(0.62, 0, 390, 255, 420, 10);
    for (const x of [430, 690]) {
      box(0.1, 0, x - 8, 332, 96, 106);
      box(1, 0, x, 340, 80, 90);
    }
    box(0.1, 0, 548, 372, 104, 145);
    box(1, 0, 556, 380, 88, 137);
  });
  engraveTones(canvas);
  const g = canvas.getContext('2d') as G;
  g.fillStyle = INK;
  for (const x of [430, 690]) {
    g.fillRect(x + 37, 340, 5, 90);
    g.fillRect(x, 382, 80, 5);
  }
  g.fillStyle = PAPER;
  g.fillRect(500, 285, 200, 40);
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.strokeRect(500, 285, 200, 40);
  g.fillStyle = INK;
  g.font = 'bold 27px Alegreya, Georgia, serif';
  g.textAlign = 'center';
  g.fillText('Post office', MID, 314);
  return canvas;
}

function paintEnvelope(marked: boolean): HTMLCanvasElement {
  return canvasOf(150, 100, (g) => {
    g.fillStyle = PAPER;
    g.strokeStyle = INK;
    g.lineWidth = 3;
    g.fillRect(4, 4, 142, 92);
    g.strokeRect(4, 4, 142, 92);
    g.lineWidth = 2;
    g.stroke(new Path2D('M26 44H72M26 55H64M26 66H76'));
    g.strokeStyle = RED;
    g.lineWidth = 3;
    g.strokeRect(108, 14, 27, 33);
    g.lineWidth = 1.5;
    for (let y = 20; y < 45; y += 5) g.stroke(new Path2D(`M111 ${y}H132`));
    if (!marked) return;
    g.save();
    g.translate(96, 74);
    g.rotate(-0.12);
    g.lineWidth = 3;
    g.strokeRect(-32, -10, 64, 20);
    g.stroke(new Path2D('M-24 0H24'));
    g.restore();
  });
}

/** Darkness as printed lines, thicker away from the middle. */
function paintDark(reach: number, y0: number): HTMLCanvasElement {
  return canvasOf(W, H, (g) => {
    g.strokeStyle = INK;
    for (let y = 0; y < H + 5; y += 5)
      for (let x = 0; x < W; x += 8) {
        const away = Math.hypot((x - MID) / reach, (y - y0) / (reach * 0.8));
        const dark = clamp((away - 0.55) / 0.6);
        if (!dark) continue;
        g.lineWidth = dark * 6;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 8.5, y);
        g.stroke();
      }
  });
}

/** Paints everything once. Takes a moment, so it happens while the title is up. */
export function paintIntro(): Record<string, Scene> {
  const office = paintOffice();
  const counter = paintCounter();
  const bag = paintBag();
  const envelopes = [paintEnvelope(true), paintEnvelope(false)];
  const shape = stranger();
  const lump = [portrait(shape, RED, 0), portrait(shape, RED, 1)] as const;
  const night = paintDark(430, 420);
  const deep = paintDark(210, 330);

  const put = (g: G, picture: CanvasImageSource, x: number, y: number, scale: number, turn = 0) => {
    const { width, height } = picture as HTMLCanvasElement;
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.scale(scale, scale);
    g.drawImage(picture, -width / 2, -height / 2);
    g.restore();
  };
  const rain = (g: G, t: number, many: number) => {
    // New places on every frame, like a flickering print
    const random = makeRng(Math.floor(t * 12) + 1);
    g.strokeStyle = PAPER;
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i < many; i++) {
      const x = random() * (W + 80);
      const y = random() * H;
      const long = 18 + random() * 26;
      g.moveTo(x, y);
      g.lineTo(x - long * 0.28, y + long);
    }
    g.stroke();
  };
  /** The room, with the bag standing in the middle. `press` squashes the bag. */
  const room = (g: G, press = 0, behind?: () => void) => {
    g.drawImage(counter, 0, 0, W, H);
    behind?.();
    g.save();
    g.translate(MID, 610);
    g.scale(1 + press * 0.05, 1 - press * 0.08);
    g.drawImage(bag, -230, -262, 460, 265);
    g.restore();
  };
  const letter = (g: G, i: number, x: number, y: number, turn: number, scale = 1) =>
    put(g, envelopes[i % 2] as HTMLCanvasElement, x, y, scale, turn);
  /** The thing in the bag. `up` is how far it has come out. */
  const creature = (g: G, up: number, open: boolean) => {
    g.save();
    // Nothing of it shows below the bag
    g.beginPath();
    g.rect(0, 0, W, 560);
    g.clip();
    g.drawImage(lump[open ? 1 : 0], MID - 215, mix(420, 118, up), 430, 430);
    g.restore();
  };

  const places = makeRng(7);
  const heap = Array.from({ length: 14 }, (_, i) => ({
    x: MID - 170 + (i % 7) * 57 + places() * 16,
    y: 372 - Math.floor(i / 7) * 52 - places() * 26,
    turn: (places() - 0.5) * 0.9,
  }));
  const ink = Array.from({ length: 54 }, (_, i) => ({
    glyph: 'aeiourstnlhdwm'[i % 14] as string,
    x: MID + (places() - 0.5) * 760,
    y: 40 + places() * 420,
    toX: MID + (places() - 0.5) * 230,
    toY: 330 + places() * 190,
    late: places() * 0.45,
    size: 30 + places() * 34,
  }));

  return {
    office(g, p, t) {
      const near = 1 + smooth(p) * 0.16;
      g.save();
      g.translate(MID, 420);
      g.scale(near, near);
      g.translate(-MID, -420);
      g.drawImage(office, 0, 0);
      // Letters blow in at the door
      for (let i = 0; i < 4; i++) {
        const k = between(p, 0.12 + i * 0.17, 0.5 + i * 0.17);
        if (!k || k === 1) continue;
        const x = mix(i % 2 ? 1000 : 180, MID, smooth(k));
        const y = mix(160 + i * 30, 450, k) - Math.sin(k * Math.PI) * 70;
        letter(g, i, x, y, (1 - k) * (i % 2 ? 5 : -5), mix(0.62, 0.2, k));
      }
      g.restore();
      rain(g, t, 120);
    },

    pile(g, p) {
      const landed = (i: number) => between(p, i * 0.062, i * 0.062 + 0.11);
      const hit = heap.some((_, i) => landed(i) > 0.85 && landed(i) < 1);
      room(g, hit ? 0.5 : 0, () => {
        heap.forEach(({ x, y, turn }, i) => {
          const k = landed(i);
          if (k) letter(g, i, x, mix(-70, y, k * k), turn + (1 - k) * 2.2, 0.94);
        });
      });
      g.drawImage(night, 0, 0);
    },

    rain(g, p, t) {
      if (p < 0.42) {
        room(g, 0, () => {
          for (const [i, { x, y, turn }] of heap.entries()) letter(g, i, x, y, turn, 0.94);
        });
        g.drawImage(night, 0, 0);
        g.strokeStyle = PAPER;
        g.fillStyle = PAPER;
        for (let i = 0; i < 5; i++) {
          const k = (t * 1.25 + i * 0.37) % 1;
          const x = MID - 150 + ((i * 97) % 300);
          if (k < 0.6) {
            const y = mix(-20, 335, (k / 0.6) ** 2);
            g.fill(
              new Path2D(
                `M${x} ${y - 22}C${x - 9} ${y} ${x - 6} ${y + 9} ${x} ${y + 9}C${x + 6} ${y + 9} ${x + 9} ${y} ${x} ${y - 22}Z`,
              ),
            );
          } else {
            g.lineWidth = 3;
            g.beginPath();
            g.ellipse(x, 340, (k - 0.6) * 95, (k - 0.6) * 30, 0, 0, 7);
            g.stroke();
          }
        }
        return;
      }
      // Inside the bag: the letters let go of the paper and gather
      const q = between(p, 0.42, 1);
      g.fillStyle = INK;
      g.fillRect(0, 0, W, H);
      const full = smooth(between(q, 0.3, 0.95));
      g.save();
      g.beginPath();
      g.rect(0, mix(560, 150, full), W, H);
      g.clip();
      g.drawImage(lump[0], MID - 215, 148, 430, 430);
      // Its eye is still shut
      g.fillStyle = RED;
      g.beginPath();
      g.arc(MID - 215 + 206 * 0.896, 148 + 216 * 0.896, 17, 0, 7);
      g.fill();
      g.restore();
      g.fillStyle = PAPER;
      g.textAlign = 'center';
      for (const l of ink) {
        const k = smooth(between(q, l.late, l.late + 0.5));
        if (k === 1) continue;
        g.save();
        g.translate(mix(l.x, l.toX, k), mix(l.y, l.toY, k));
        g.rotate(k * 2.5 * (l.x > MID ? 1 : -1));
        g.scale(1 - k * 0.45, 1 + Math.sin(k * Math.PI) * 0.7);
        g.font = `${l.size}px Alegreya, Georgia, serif`;
        g.fillText(l.glyph, 0, 0);
        g.restore();
      }
    },

    eye(g, p) {
      const wide = smooth(between(p, 0.4, 0.52)) * (p > 0.72 && p < 0.77 ? 0.1 : 1);
      const jolt = p > 0.16 && p < 0.22 ? 1 : p > 0.3 && p < 0.35 ? 0.7 : 0;
      room(g, jolt, () => {
        g.fillStyle = INK;
        g.beginPath();
        g.ellipse(MID, 372, 150, 74, 0, 0, 7);
        g.fill();
        if (!wide) return;
        g.fillStyle = PAPER;
        g.beginPath();
        g.ellipse(MID, 344, 32, 32 * wide, 0, 0, 7);
        g.fill();
        const look = p > 0.62 ? (p > 0.8 ? -10 : 10) : 0;
        g.fillStyle = '#4A0D1B';
        g.beginPath();
        g.ellipse(MID + look, 344, 15, 15 * wide, 0, 0, 7);
        g.fill();
      });
      g.drawImage(deep, 0, 0);
    },

    hungry(g, p, t) {
      const up = smooth(between(p, 0.02, 0.2));
      const eaten = Math.floor(between(p, 0.48, 0.92) * 7);
      const eating = eaten > 0 && eaten < 7;
      const open = eating && Math.floor(t * 5) % 2 === 0;
      room(g, open ? 0.25 : 0, () => creature(g, up, open));
      // A page comes near, and goes away in bites
      const near = smooth(between(p, 0.2, 0.46));
      const x = mix(MID - 560, MID + 6, near);
      const left = 1 - eaten / 7;
      if (left > 0) {
        g.save();
        g.translate(x - 220 + (eating ? eaten * 14 : 0), 318 + Math.sin(t * 2) * 4);
        g.rotate(-0.06);
        g.beginPath();
        for (let i = 0; i <= 8; i++) {
          const bite = eaten ? (i % 2 ? 16 : 0) : 0;
          g.lineTo(-90 + 180 * left - bite, -60 + i * 15);
        }
        g.lineTo(-90, 60);
        g.lineTo(-90, -60);
        g.closePath();
        g.fillStyle = PAPER;
        g.fill();
        g.strokeStyle = INK;
        g.lineWidth = 3;
        g.stroke();
        g.clip();
        g.fillStyle = INK;
        g.textAlign = 'left';
        g.font = '27px Alegreya, Georgia, serif';
        ['Dear Anna,', 'the boat is late', 'and the sea is'].forEach((line, i) => {
          g.fillText(line, -78, -28 + i * 33);
        });
        g.restore();
      }
      g.drawImage(night, 0, 0);
    },

    clerk(g, p) {
      // It ducks when the door opens, then has to look after all
      const hide = smooth(between(p, 0.08, 0.2)) - 0.72 * smooth(between(p, 0.6, 0.8));
      const seen = () => {
        const press = p > 0.6 && p < 0.66 ? 0.6 : 0;
        room(g, press, () => creature(g, 1 - hide * 0.8, false));
      };
      seen();
      g.drawImage(night, 0, 0);
      // The door behind us opens, and its light falls across the room
      const open = smooth(between(p, 0.08, 0.4));
      if (open) {
        g.save();
        g.beginPath();
        g.moveTo(MID - 90 * open, H);
        g.lineTo(MID - 640 * open, 0);
        g.lineTo(MID + 640 * open, 0);
        g.lineTo(MID + 90 * open, H);
        g.closePath();
        g.clip();
        seen();
        g.restore();
      }
      // The new clerk steps in: cap, coat and a lantern, seen from behind
      const step = smooth(between(p, 0.26, 0.5));
      if (!step) return;
      const x = MID + 215;
      g.save();
      g.translate(x, mix(H + 430, H + 8, step) + Math.sin(step * 9) * 5 * (1 - step));
      g.fillStyle = INK;
      g.strokeStyle = PAPER;
      g.lineWidth = 5;
      const clerk = new Path2D(
        'M-128 0C-134-120-128-214-92-238C-70-252-44-256-36-268C-54-288-60-316-54-340L-76-346L-72-362L-56-364C-54-398 54-398 56-364L72-362L76-346L54-340C60-316 54-288 36-268C44-256 70-252 92-238C128-214 134-120 128 0Z',
      );
      g.stroke(clerk);
      g.fill(clerk);
      // The band of the cap and the seam of the coat
      g.lineWidth = 4;
      g.stroke(new Path2D('M-56-360C-30-350 30-350 56-360M0-236V0M-34-262C-14-250 14-250 34-262'));
      g.restore();
    },
  };
}
