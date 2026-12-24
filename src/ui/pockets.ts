import { button, make } from './element';
import { wiggle } from './motion';

/** The pieces it remembers. Pressing one puts it back. */
export type Pocket = { piece: string; saves: number };

/** Below this a pocket is drawn worn, because something else would serve better. */
const WORTH_KEEPING = 3;

export type PocketOptions = {
  /** Can be pressed right now. */
  usable: boolean;
  /** This letter does not allow swapping at all. */
  locked: boolean;
  /** The savings count for another letter than the one on the desk. */
  elsewhere: boolean;
  /** Draws the eye to the crosses. */
  asking: boolean;
};

const CROSS =
  '<svg class="cross" viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 5.5 14.5 14.5M14.5 5.5 5.5 14.5"/></svg>';

export function createPockets(host: HTMLElement, onPutBack: (piece: string) => void) {
  const row = make('div', 'pockets', host);
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'Pieces it remembers');
  return {
    show(held: readonly Pocket[], room: number, o: PocketOptions) {
      const focused = [...row.children].indexOf(document.activeElement as Element);
      const useless = o.elsewhere ? 'no use there' : 'no use here';
      row.textContent = '';
      for (let i = 0; i < Math.max(room, held.length); i++) {
        const pocket = held[i];
        if (!pocket) {
          make('span', 'pocket', row);
          continue;
        }
        const saves = pocket.saves > 0 ? `saves ${pocket.saves}` : useless;
        const put = button(row, pocket.piece, () => onPutBack(pocket.piece), 'pocket full');
        put.classList.toggle('weak', pocket.saves < WORTH_KEEPING);
        put.classList.toggle('asking', o.asking);
        put.disabled = !o.usable;
        put.setAttribute('aria-label', `Put back ${pocket.piece}, ${saves}`);
        make('small', '', put, saves);
        if (!o.locked) put.insertAdjacentHTML('beforeend', CROSS);
      }
      if (focused >= 0) {
        const buttons = row.querySelectorAll<HTMLElement>('button:enabled');
        buttons[Math.min(focused, buttons.length - 1)]?.focus();
      }
    },
    /** Shakes when there is no room left. */
    refuse: () => wiggle(row),
  };
}

/** How many bites the letter takes, against how many fit in one night. */
export function createDawnBar(host: HTMLElement) {
  const box = make('div', 'night', host);
  box.innerHTML =
    '<div class="count"></div><div class="bar" aria-hidden="true"><div class="bites"></div><div class="dawn-line"></div></div>';
  const part = (name: string) => box.querySelector(`.${name}`) as HTMLElement;
  return {
    /** `eating` counts up while it eats; otherwise this is what it would need. */
    show(bites: number, limit: number | null, eating = false) {
      box.classList.toggle('endless', limit === null);
      if (limit === null) return;
      const over = bites > limit;
      const whole = Math.max(limit * 1.45, bites);
      const verdict = document.createElement('b');
      verdict.textContent = over ? 'Too slow.' : 'In time.';
      part('count').replaceChildren(
        ...(eating
          ? [`${bites} bites taken, dawn comes after ${limit}`]
          : [verdict, ` ${bites} bites, dawn comes after ${limit}`]),
      );
      part('bites').style.width = `${(bites / whole) * 100}%`;
      part('bites').classList.toggle('over', over);
      part('dawn-line').style.left = `${(limit / whole) * 100}%`;
    },
  };
}
