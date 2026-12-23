import content from '../../content/opening.json';
import { INKS } from '../engraving/inks';
import { wait } from '../ui/motion';
import type { Room } from '../ui/room';

const GAP = 5;
const STEP = 8;

type Lamp = { x: number; y: number; wide: number; tall: number };

/** The dark, printed like everything else: lines that grow thicker away from the lamp. */
function paintDark(canvas: HTMLCanvasElement, lamp: Lamp) {
  const { innerWidth: w, innerHeight: h } = window;
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  g.strokeStyle = INKS.counter.world;
  for (let y = 0; y < h + GAP; y += GAP)
    for (let x = 0; x < w; x += STEP) {
      const away = Math.hypot((x - lamp.x) / lamp.wide, (y - lamp.y) / lamp.tall);
      const dark = Math.min(1, Math.max(0, (away - 0.75) / 0.75));
      if (!dark) continue;
      g.lineWidth = dark * (GAP + 1);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + STEP + 0.5, y);
      g.stroke();
    }
}

/** A dark counter with one lamp, until the first piece comes loose. */
export function darken(room: Room) {
  const dark = document.createElement('canvas');
  dark.className = 'dark';
  dark.setAttribute('aria-hidden', 'true');
  room.desk.append(dark);
  const paint = () => {
    // The lamp reaches the creature and the scrap in front of it
    const boxes = [room.corner, room.desk.querySelector('.sheet') ?? room.corner].map((e) =>
      e.getBoundingClientRect(),
    );
    const left = Math.min(...boxes.map((b) => b.left));
    const right = Math.max(...boxes.map((b) => b.right));
    const top = Math.min(...boxes.map((b) => b.top));
    const bottom = Math.max(...boxes.map((b) => b.bottom));
    paintDark(dark, {
      x: (left + right) / 2,
      y: (top + bottom) / 2,
      wide: (right - left) * 0.62,
      tall: Math.max(170, (bottom - top) * 0.6),
    });
  };
  const waiting = new MutationObserver(() => {
    if (!room.desk.querySelector('.sheet')) return;
    waiting.disconnect();
    paint();
  });
  waiting.observe(room.desk, { childList: true });
  paint();
  addEventListener('resize', paint);
  return {
    /** The lights come on. */
    async light() {
      waiting.disconnect();
      removeEventListener('resize', paint);
      dark.classList.add('lit');
      await wait(700);
      setTimeout(() => dark.remove(), 900);
    },
  };
}

/** The first screen: the name of the game and one button. */
export function showStart(host: HTMLElement): Promise<void> {
  const sheet = titleSheet(host, content.about);
  const start = document.createElement('button');
  start.type = 'button';
  start.className = 'main';
  start.textContent = content.start;
  sheet.append(start);
  return new Promise((done) => {
    start.addEventListener('click', () => {
      sheet.remove();
      done();
    });
  });
}

function titleSheet(host: HTMLElement, line: string): HTMLElement {
  const sheet = document.createElement('div');
  sheet.className = 'sheet title unfold';
  const name = document.createElement('h1');
  name.textContent = content.title;
  const under = document.createElement('p');
  under.textContent = line;
  sheet.append(name, under);
  host.append(sheet);
  return sheet;
}

/** The title with a choice under it, for a player who comes back or has finished a night. */
export function choose<T extends string>(
  room: Room,
  line: string,
  choices: [T, string][],
  picture?: HTMLElement | null,
): Promise<T> {
  const sheet = titleSheet(room.desk, line);
  if (picture) sheet.querySelector('p')?.before(picture);
  const row = document.createElement('div');
  row.className = 'row';
  sheet.append(row);
  return new Promise((done) => {
    choices.forEach(([id, label], i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      if (!i) button.className = 'main';
      button.addEventListener('click', () => {
        sheet.remove();
        done(id);
      });
      row.append(button);
      if (!i) room.offerFocus(button);
    });
  });
}
