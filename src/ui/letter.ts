import { sound } from '../audio/sound';
import { findAll, split } from '../nlp/pieces';
import { isCalm, wait } from './motion';

export type LetterOptions = {
  text: string;
  /** A stamp on the corner, such as "Do not tear". */
  mark?: string | undefined;
  look?: 'scrap' | 'old' | undefined;
  onTear(piece: string): void;
  onLocked(): void;
  /** A gap was pressed: this piece should come back. */
  onPutBack(piece: string): void;
  /** What tearing the marked piece would bring, shown beside the finger. */
  preview(piece: string): string;
};

export type LetterView = {
  element: HTMLElement;
  /** Cuts the text into these pieces, and undoes any eating. */
  show(pieces: readonly string[]): void;
  setLocked(on: boolean): void;
  /** Every copy of the piece flies to the target. Resolves to how many there were. */
  flyTo(
    piece: string,
    target: () => [number, number],
    onArrive: (i: number) => void,
  ): Promise<number>;
  /** Eats what is left, letter by letter. `onBite` counts bites, pieces included. */
  eatLetters(
    onBite: (n: number) => void,
    limit: number | null,
    o?: { upTo?: number; pace?: number },
  ): Promise<number>;
  /** The paper vanishes into the target. With `spitBack` it comes out again. */
  swallowInto(target: () => [number, number], spitBack?: () => Promise<void>): Promise<void>;
  /** The letters of a piece that was put back drop into place. */
  settle(piece: string): void;
  /** Shakes copies of a piece as a hint. */
  wiggle(piece: string, all: boolean): void;
  focus(): void;
  remove(): void;
};

type Selection = { word: number; from: number; to: number };

const make = (tag: string, className: string, parent?: HTMLElement) => {
  const element = document.createElement(tag);
  element.className = className;
  parent?.append(element);
  return element;
};

/** Punctuation at the ends of a selection does not count. */
const bare = (s: string) =>
  s
    .replace(/^[^\p{L}']+|[^\p{L}']+$/gu, '')
    .replace(/[^\p{L}']/gu, ' ')
    .toLowerCase();

export function createLetter(host: HTMLElement, o: LetterOptions): LetterView {
  const calm = isCalm();
  const words = o.text.split(/\s+/).filter(Boolean);
  const sheet = make('div', `sheet unfold ${o.look ?? ''}`, host);
  const normalText = make('p', 'for-screen-readers', sheet);
  normalText.textContent = o.text;
  const board = make('div', 'words', sheet);
  board.tabIndex = 0;
  board.setAttribute('role', 'application');
  board.setAttribute(
    'aria-label',
    'Letter. Arrow keys move, Shift with arrows marks letters, Enter tears them off.',
  );
  const print = make('div', 'print', board);
  print.setAttribute('aria-hidden', 'true');
  const slots = words.map((_, i) => {
    if (i) print.append(' ');
    return make('span', 'word', print);
  });
  const mark = o.mark ? make('div', 'mark', sheet) : null;
  if (mark && o.mark) mark.textContent = o.mark;
  const tag = make('div', 'tag', document.body);
  tag.setAttribute('role', 'status');
  tag.hidden = true;

  let locked = false;
  let selection: Selection | null = null;
  let dragging = false;
  let cursor: Selection = { word: 0, from: 0, to: 0 };
  let marked = '';

  const lettersIn = (word: number) => [
    ...(slots[word]?.querySelectorAll<HTMLElement>('.ch') ?? []),
  ];
  const segments = () => [...print.querySelectorAll<HTMLElement>('.seg')];
  const copiesOf = (piece: string) =>
    findAll(o.text, piece).map(({ word, start }) =>
      lettersIn(word).slice(start, start + piece.length),
    );

  function show(pieces: readonly string[]) {
    words.forEach((word, w) => {
      const slot = slots[w] as HTMLElement;
      slot.textContent = '';
      for (const part of split(word, pieces).parts) {
        const seg = make('span', part.piece ? 'seg hole' : 'seg', slot);
        if (part.piece) seg.dataset.piece = part.piece;
        // Not Array.from: positions count the same way the rules count them
        for (const c of part.text.split('')) make('span', 'ch', seg).textContent = c;
      }
    });
  }

  function clearMarks() {
    for (const c of print.querySelectorAll('.match, .sel, .cursor'))
      c.classList.remove('match', 'sel', 'cursor');
    tag.hidden = true;
  }

  const selected = () => {
    if (!selection) return '';
    const { word, from, to } = selection;
    return bare((words[word] ?? '').slice(Math.min(from, to), Math.max(from, to) + 1));
  };

  function paint(near?: { x: number; y: number }) {
    clearMarks();
    if (!selection) return;
    const { word, from, to } = selection;
    const letters = lettersIn(word);
    const piece = selected();
    if (piece.length > 1) for (const c of copiesOf(piece).flat()) c.classList.add('match');
    for (const c of letters.slice(Math.min(from, to), Math.max(from, to) + 1))
      c.classList.add('sel');
    if (piece.length > 1) {
      tag.textContent = o.preview(piece);
      tag.hidden = false;
      const box = letters[to]?.getBoundingClientRect();
      const x = near?.x ?? box?.right ?? 0;
      const y = near?.y ?? box?.top ?? 0;
      tag.style.left = `${Math.max(8, Math.min(innerWidth - tag.offsetWidth - 8, x + 12))}px`;
      tag.style.top = `${Math.max(4, y - 58)}px`;
      if (piece !== marked) sound.crumb();
    }
    marked = piece;
  }

  function refuse() {
    if (mark && !calm)
      mark.animate(
        [
          { transform: 'rotate(-4deg)' },
          { transform: 'rotate(5deg) scale(1.15)' },
          { transform: 'rotate(-4deg)' },
        ],
        { duration: 320 },
      );
    o.onLocked();
  }

  function finish() {
    const piece = selected();
    const at = selection ?? cursor;
    const gap = lettersIn(at.word)[at.to]?.closest<HTMLElement>('.hole');
    selection = null;
    dragging = false;
    marked = '';
    clearMarks();
    if (piece.length < 2 && gap?.dataset.piece) o.onPutBack(gap.dataset.piece);
    else o.onTear(piece);
  }

  board.addEventListener('pointerdown', (e) => {
    const letter = (e.target as Element).closest('.ch');
    const word = slots.findIndex((slot) => slot.contains(letter));
    if (!letter || word < 0 || !e.isPrimary) return;
    sound.unlock();
    if (locked) {
      refuse();
      return;
    }
    board.setPointerCapture(e.pointerId);
    const at = lettersIn(word).indexOf(letter as HTMLElement);
    selection = { word, from: at, to: at };
    cursor = selection;
    dragging = true;
    paint({ x: e.clientX, y: e.clientY });
  });
  board.addEventListener('pointermove', (e) => {
    if (!dragging || !selection) return;
    let to = selection.from;
    let closest = Number.POSITIVE_INFINITY;
    lettersIn(selection.word).forEach((c, i) => {
      const { left, right } = c.getBoundingClientRect();
      const away = Math.abs(e.clientX - (left + right) / 2);
      if (away < closest) {
        closest = away;
        to = i;
      }
    });
    if (to === selection.to) return;
    selection = { ...selection, to };
    paint({ x: e.clientX, y: e.clientY });
  });
  board.addEventListener('pointerup', () => {
    if (dragging) finish();
  });
  board.addEventListener('pointercancel', () => {
    dragging = false;
    selection = null;
    clearMarks();
  });

  /** One letter along, into the next word if needed. Up and down jump whole words. */
  function step(from: Selection, key: string): Selection {
    const forward = key === 'ArrowRight' || key === 'ArrowDown';
    const whole = key === 'ArrowUp' || key === 'ArrowDown';
    const to = from.to + (forward ? 1 : -1);
    if (!whole && to >= 0 && to < (words[from.word] ?? '').length) {
      return { word: from.word, from: to, to };
    }
    const word = Math.max(0, Math.min(words.length - 1, from.word + (forward ? 1 : -1)));
    if (word === from.word) return from;
    const at = whole || forward ? 0 : (words[word] ?? '').length - 1;
    return { word, from: at, to: at };
  }
  const showCursor = () => {
    clearMarks();
    lettersIn(cursor.word)[cursor.to]?.classList.add('cursor');
  };
  board.addEventListener('focus', () => {
    if (!dragging && !locked && board.matches(':focus-visible')) showCursor();
  });
  board.addEventListener('blur', () => {
    if (dragging) return;
    selection = null;
    clearMarks();
  });
  board.addEventListener('keydown', (e) => {
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      if (locked) return;
      if (e.shiftKey) {
        const start = selection ?? cursor;
        const next = step({ ...start, from: start.to }, e.key);
        if (next.word !== start.word) return;
        selection = { word: start.word, from: start.from, to: next.to };
        cursor = { word: start.word, from: next.to, to: next.to };
        paint();
      } else {
        selection = null;
        cursor = step({ ...cursor, from: cursor.to }, e.key);
        showCursor();
      }
    } else if (e.key === 'Escape') {
      selection = null;
      showCursor();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      sound.unlock();
      if (locked) refuse();
      else finish();
    }
  });

  show([]);

  return {
    element: sheet,
    show,
    setLocked(on) {
      locked = on;
      sheet.classList.toggle('locked', on);
    },
    async flyTo(piece, target, onArrive) {
      const torn = segments().filter((s) => s.dataset.piece === piece);
      const gap = calm ? 20 : Math.max(45, 110 - torn.length * 5);
      await Promise.all(
        torn.map(async (seg, i) => {
          await wait(i * gap);
          const box = seg.getBoundingClientRect();
          const flying = make('div', 'flying', document.body);
          flying.textContent = seg.textContent;
          flying.style.left = `${box.left}px`;
          flying.style.top = `${box.top}px`;
          flying.style.fontSize = getComputedStyle(seg).fontSize;
          sound.rip(i ? 0.22 : 0.5);
          const [tx, ty] = target();
          const dx = tx - box.left - box.width / 2;
          const dy = ty - box.top - box.height / 2;
          const tilt = i % 2 ? 1 : -1;
          await flying.animate(
            calm
              ? [{ opacity: 1 }, { opacity: 0 }]
              : [
                  { transform: 'none' },
                  {
                    transform: `translate(${dx * 0.12}px,${-46 - (i % 3) * 14}px) rotate(${tilt * 9}deg) scale(1.18)`,
                    offset: 0.32,
                    easing: 'cubic-bezier(.6,0,.9,.6)',
                  },
                  { transform: `translate(${dx}px,${dy}px) rotate(${tilt * 70}deg) scale(.3)` },
                ],
            { duration: calm ? 160 : 470 },
          ).finished;
          flying.remove();
          onArrive(i);
        }),
      );
      return torn.length;
    },
    async eatLetters(onBite, limit, { upTo = 1, pace = 42 } = {}) {
      const crumbs = segments().flatMap((s) =>
        s.dataset.piece || !/[\p{L}']/u.test(s.textContent ?? '')
          ? []
          : [...s.querySelectorAll<HTMLElement>('.ch')],
      );
      let bites = segments().filter((s) => s.dataset.piece).length;
      for (const crumb of crumbs.slice(0, Math.ceil(crumbs.length * upTo))) {
        crumb.classList.add('now');
        await wait(pace);
        crumb.classList.replace('now', 'done');
        bites++;
        onBite(bites);
        if (limit !== null && bites > limit) break;
      }
      return bites;
    },
    async swallowInto(target, spitBack) {
      const box = sheet.getBoundingClientRect();
      const [tx, ty] = target();
      const dx = tx - box.left - box.width / 2;
      const dy = ty - box.top - box.height / 2;
      const inside = { transform: `translate(${dx}px,${dy}px) rotate(-38deg) scale(.04)` };
      sound.swallow();
      const going = sheet.animate(
        [
          { transform: 'none' },
          {
            transform: `translate(${dx * 0.35}px,${dy * 0.35 - 30}px) rotate(-14deg) scale(.55,.4)`,
            offset: 0.5,
          },
          inside,
        ],
        { duration: calm ? 1 : 680, easing: 'ease-in', fill: 'forwards' },
      );
      await going.finished;
      sound.thud();
      if (!spitBack) {
        sheet.style.visibility = 'hidden';
        return;
      }
      await spitBack();
      going.cancel();
      await sheet.animate(
        [
          inside,
          {
            transform: `translate(${dx * 0.4}px,${dy * 0.4 - 70}px) rotate(16deg) scale(.6)`,
            offset: 0.5,
          },
          { transform: 'rotate(-1.2deg)' },
        ],
        { duration: calm ? 1 : 620, easing: 'ease-out' },
      ).finished;
      sound.thud();
    },
    settle(piece) {
      if (calm) return;
      copiesOf(piece).forEach((letters, i) => {
        for (const c of letters)
          c.animate(
            [
              { transform: 'translateY(-34px)', color: 'var(--accent)', opacity: 0 },
              { transform: 'translateY(4px)', color: 'var(--accent)', opacity: 1, offset: 0.7 },
              { transform: 'none', color: 'var(--accent)' },
            ],
            { duration: 420, delay: Math.min(i, 5) * 60, fill: 'backwards', easing: 'ease-in' },
          );
      });
    },
    wiggle(piece, all) {
      const copies = copiesOf(piece);
      for (const c of (all ? copies : copies.slice(0, 1)).flat()) {
        c.classList.remove('wiggle');
        void c.offsetWidth;
        c.classList.add('wiggle');
      }
    },
    focus: () => board.focus(),
    remove() {
      sheet.remove();
      tag.remove();
    },
  };
}
