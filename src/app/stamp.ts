import opening from '../../content/opening.json';
import text from '../../content/stamp.json';
import { sound } from '../audio/sound';
import type { Creature } from '../creature/creature';
import { portrait } from '../creature/portrait';
import { boundsOf } from '../creature/puppet';
import { INKS, PAPER } from '../engraving/inks';
import type { DeskItem } from '../rules/desk';
import { harbourPicture } from '../scenes/harbour';
import { button, make } from '../ui/element';
import { fill } from '../ui/fill';
import { fitText } from '../ui/fit-text';
import { DRAWINGS } from '../ui/postmark';

const [W, H] = [1200, 1500];
const { world: INK, creature: SECOND } = INKS.harbour;
/** The stamp on its background, and the picture on the stamp. */
const PAPER_BOX = { x: 90, y: 90, w: 1020, h: 1320 };
const PICTURE = { x: 140, y: 140, w: 920, h: 770 };
const HOLE = 14;

/** One small postmark for each opened item of the desk, along the top of the picture. */
export const POSTMARKS: Record<DeskItem, { x: number; y: number; r: number }> = {
  turkey: { x: 664, y: 236, r: 66 },
  strict: { x: 816, y: 228, r: 66 },
  own: { x: 968, y: 236, r: 66 },
};

/** Paper that always stays empty: beside the picture and under the text. For the tests. */
export const MARGIN = [
  { x: 112, y: 120, w: 24, h: 1260 },
  { x: 1064, y: 120, w: 24, h: 1260 },
  { x: 140, y: 1378, w: 920, h: 10 },
];

const font = (size: number, style = '') => `${style} ${size}px Alegreya, Georgia, serif`.trim();

function surface(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, g: canvas.getContext('2d') as CanvasRenderingContext2D };
}

/** A sheet of paper with a row of holes along every side. */
function perforated(): HTMLCanvasElement {
  const { canvas, g } = surface(W, H);
  const { x, y, w, h } = PAPER_BOX;
  g.fillStyle = PAPER;
  g.fillRect(x, y, w, h);
  g.globalCompositeOperation = 'destination-out';
  const hole = (cx: number, cy: number) => {
    g.beginPath();
    g.arc(cx, cy, HOLE, 0, 7);
    g.fill();
  };
  const [across, down] = [Math.round(w / 44), Math.round(h / 44)];
  for (let i = 0; i <= across; i++) for (const side of [y, y + h]) hole(x + (w * i) / across, side);
  for (let i = 0; i <= down; i++) for (const side of [x, x + w]) hole(side, y + (h * i) / down);
  return canvas;
}

/** The creature on the pier, cut out of its own square and as large as the picture allows. */
function paintCreature(g: CanvasRenderingContext2D, { shape }: Creature) {
  const mask = shape.masks[0] as Uint8Array;
  const { left, right, top, bottom } = boundsOf(mask, shape.size);
  const [w, h] = [right - left + 1, bottom - top + 1];
  const scale = Math.min(600 / w, 500 / h);
  g.drawImage(
    portrait(shape, SECOND, 0, 6),
    left,
    top,
    w,
    h,
    PICTURE.x + 380 - (w * scale) / 2,
    PICTURE.y + 700 - h * scale,
    w * scale,
    h * scale,
  );
}

/** A postmark with today's date, not quite straight. */
function paintPostmark(g: CanvasRenderingContext2D, day: Date) {
  g.save();
  g.translate(938, 1248);
  g.rotate(-0.16);
  g.strokeStyle = g.fillStyle = SECOND;
  g.lineWidth = 5;
  for (const r of [112, 76]) {
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.stroke();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const month = day.toLocaleDateString('en-GB', { month: 'short' });
  g.font = font(38, '700');
  g.fillText(`${day.getDate()} ${month}`, 0, -14);
  g.font = font(32, '700');
  g.fillText(String(day.getFullYear()), 0, 24);
  g.font = font(27, '700');
  const around = [...opening.title];
  around.forEach((letter, i) => {
    g.save();
    g.rotate((i - (around.length - 1) / 2) * 0.235);
    g.fillText(letter, 0, -93);
    g.restore();
  });
  g.restore();
}

function paintDeskMark(g: CanvasRenderingContext2D, item: DeskItem) {
  const { x, y, r } = POSTMARKS[item];
  const ring = (size: number) => {
    g.beginPath();
    g.arc(0, 0, size, 0, 7);
  };
  g.save();
  g.translate(x, y);
  ring(r);
  g.fillStyle = PAPER;
  g.fill();
  g.strokeStyle = SECOND;
  g.lineWidth = 4;
  for (const size of [r - 6, r - 14]) {
    ring(size);
    g.stroke();
  }
  const scale = (r - 6) / 47;
  g.scale(scale, scale);
  g.translate(-50, -50);
  g.lineWidth = 4 / scale;
  g.stroke(new Path2D(DRAWINGS[item]));
  g.restore();
}

/**
 * The creature as a postage stamp, with its name, the line the player kept, and a postmark for
 * every item opened at the desk.
 */
export async function renderStamp(
  c: Creature,
  line: string,
  opened: readonly DeskItem[] = [],
): Promise<Blob> {
  const { canvas, g } = surface(W, H);
  await Promise.all(
    [font(60, 'italic'), font(60, '700')].map((f) => document.fonts.load(f, `${c.name}${line}`)),
  ).catch(() => {});

  g.fillStyle = INK;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = PAPER;
  g.lineWidth = 2;
  g.beginPath();
  for (let y = -40; y < H + 40; y += 13)
    for (let x = 0; x <= W; x += 20) {
      const at = y + Math.sin(x / 120 + y / 190) * 16;
      if (x) g.lineTo(x, at);
      else g.moveTo(x, at);
    }
  g.stroke();
  const stamp = perforated();
  g.shadowColor = '#0c2038';
  g.shadowOffsetY = 16;
  g.drawImage(stamp, 0, 0);
  g.shadowColor = 'transparent';

  g.drawImage(
    harbourPicture({ w: PICTURE.w, h: PICTURE.h, down: 142, pier: 250, far: 0.72 }),
    PICTURE.x,
    PICTURE.y,
  );
  paintCreature(g, c);
  for (const item of opened) paintDeskMark(g, item);

  const write = (
    words: string,
    style: string,
    box: { y: number; w: number; lines: number; from: number; to: number },
  ) => {
    const { size, lines } = fitText(words, {
      ...box,
      width: box.w,
      measure(s, px) {
        g.font = font(px, style);
        // Some letters reach further than the space they take
        const m = g.measureText(s);
        return Math.max(m.width, m.actualBoundingBoxRight);
      },
    });
    g.font = font(size, style);
    lines.forEach((l, i) => {
      g.fillText(l, PICTURE.x, box.y + size * (0.8 + i * 1.12));
    });
  };
  g.fillStyle = INK;
  const said = line.charAt(0).toUpperCase() + line.slice(1);
  write(said && `“${said}”`, 'italic', { y: 940, w: PICTURE.w, lines: 3, from: 70, to: 40 });
  write(c.name, '700', { y: 1206, w: 640, lines: 1, from: 84, to: 34 });
  g.fillStyle = SECOND;
  write(opening.title, '700', { y: 1318, w: 640, lines: 1, from: 38, to: 38 });
  paintPostmark(g, new Date());

  return new Promise((done, fail) => {
    canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('No picture'))), 'image/png');
  });
}

const fileOf = (blob: Blob) => new File([blob], 'raised-on-letters.png', { type: blob.type });
export const canShare = (blob: Blob) => !!navigator.canShare?.({ files: [fileOf(blob)] });

function saveStamp(blob: Blob) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileOf(blob).name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/** Opens the share menu of the device. Without one, the picture is saved. */
async function shareStamp(blob: Blob): Promise<void> {
  if (canShare(blob))
    try {
      await navigator.share({ files: [fileOf(blob)] });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  saveStamp(blob);
}

/** Shows the stamp, with ways to keep it. Resolves when it is closed. */
export async function showStamp(
  root: HTMLElement,
  c: Creature,
  line: string,
  opened: readonly DeskItem[],
): Promise<void> {
  const blob = await renderStamp(c, line, opened);
  const dialog = document.createElement('dialog');
  dialog.className = 'stamp-page';
  dialog.setAttribute('aria-label', text.title);
  const image = document.createElement('img');
  image.src = URL.createObjectURL(blob);
  image.width = W;
  image.height = H;
  image.alt = fill(text.alt, { name: c.name, line });
  dialog.append(image);
  const row = make('div', 'row', dialog);
  const first = canShare(blob) ? button(row, text.share, () => void shareStamp(blob)) : null;
  const save = button(row, text.save, () => saveStamp(blob));
  (first ?? save).className = 'main';
  button(row, text.close, () => dialog.close());
  root.append(dialog);
  dialog.showModal();
  sound.thud();
  return new Promise((done) => {
    dialog.addEventListener('close', () => {
      URL.revokeObjectURL(image.src);
      dialog.remove();
      done();
    });
  });
}
