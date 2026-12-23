import content from '../../content/opening.json';
import { INKS } from '../engraving/inks';
import { wait } from '../ui/motion';
import { readingTime } from '../ui/reading';
import type { Room } from '../ui/room';

const GAP = 5;
const STEP = 8;

/** The dark, printed like everything else: lines that grow thicker away from the lamp. */
function paintDark(canvas: HTMLCanvasElement, lamp: { x: number; y: number }) {
  const { innerWidth: w, innerHeight: h } = window;
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  const reach = Math.max(230, Math.min(w * 0.36, 460));
  g.strokeStyle = INKS.counter.world;
  for (let y = 0; y < h + GAP; y += GAP)
    for (let x = 0; x < w; x += STEP) {
      const away = Math.hypot((x - lamp.x) / reach, (y - lamp.y) / (reach * 0.72));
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
    const { left, top, width, height } = (
      room.desk.querySelector('.sheet') ?? room.corner
    ).getBoundingClientRect();
    paintDark(dark, { x: left + width / 2, y: top + height / 2 });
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
    /** The lights come on and the game says its name. */
    async light() {
      waiting.disconnect();
      removeEventListener('resize', paint);
      dark.classList.add('lit');
      room.message('');
      const title = showTitle(room, content.night1);
      // The end of the tearing drag, or a stray second click, does not count
      await wait(1000);
      await Promise.race([wait(readingTime(content.night1)), pressed()]);
      title.remove();
      dark.remove();
    },
  };
}

/** A click or key anywhere, for players who do not want to wait. */
const pressed = () =>
  new Promise<void>((done) => {
    const go = () => {
      removeEventListener('pointerdown', go);
      removeEventListener('keydown', go);
      done();
    };
    addEventListener('pointerdown', go);
    addEventListener('keydown', go);
  });

function showTitle(room: Room, line: string): HTMLElement {
  const sheet = document.createElement('div');
  sheet.className = 'sheet title unfold';
  const name = document.createElement('h1');
  name.textContent = content.title;
  const under = document.createElement('p');
  under.textContent = line;
  sheet.append(name, under);
  room.desk.append(sheet);
  return sheet;
}

/** The title with a choice under it, for a player who comes back or has finished a night. */
export function choose<T extends string>(
  room: Room,
  line: string,
  choices: [T, string][],
): Promise<T> {
  const sheet = showTitle(room, line);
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
