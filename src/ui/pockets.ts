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
  const row = document.createElement('div');
  row.className = 'pockets';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'Pieces it remembers');
  host.append(row);
  return {
    show(held: readonly Pocket[], room: number, o: PocketOptions) {
      const focused = [...row.children].indexOf(document.activeElement as Element);
      const useless = o.elsewhere ? 'no use there' : 'no use here';
      row.textContent = '';
      for (let i = 0; i < Math.max(room, held.length); i++) {
        const pocket = held[i];
        if (!pocket) {
          const empty = document.createElement('span');
          empty.className = 'pocket';
          row.append(empty);
          continue;
        }
        const saves = pocket.saves > 0 ? `saves ${pocket.saves}` : useless;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'pocket full';
        button.classList.toggle('weak', pocket.saves < WORTH_KEEPING);
        button.classList.toggle('asking', o.asking);
        button.disabled = !o.usable;
        button.textContent = pocket.piece;
        button.setAttribute('aria-label', `Put back ${pocket.piece}, ${saves}`);
        const note = document.createElement('small');
        note.textContent = saves;
        button.append(note);
        if (!o.locked) button.insertAdjacentHTML('beforeend', CROSS);
        button.addEventListener('click', () => onPutBack(pocket.piece));
        row.append(button);
      }
      if (focused >= 0) {
        const buttons = row.querySelectorAll<HTMLElement>('button:enabled');
        buttons[Math.min(focused, buttons.length - 1)]?.focus();
      }
    },
    /** Shakes when there is no room left. */
    refuse() {
      row.classList.remove('wiggle');
      void row.offsetWidth;
      row.classList.add('wiggle');
    },
  };
}

/** How many bites the letter takes, against how many fit in one night. */
export function createDawnBar(host: HTMLElement) {
  const box = document.createElement('div');
  box.className = 'night';
  box.innerHTML =
    '<div class="count"></div><div class="bar" aria-hidden="true"><div class="bites"></div><div class="dawn-line"></div></div>';
  host.append(box);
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
