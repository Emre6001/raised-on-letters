import { sound } from '../audio/sound';
import type { GapLetter } from './gaps';
import { isCalm } from './motion';
import type { Point, Rope, Ropes } from './rope';

const middle = (e: Element): Point => {
  const { left, top, width, height } = e.getBoundingClientRect();
  return [left + width / 2, top + height / 2];
};
/** Under a word, where a rope is tied. */
export const under = (e: Element): Point => {
  const { left, bottom, width } = e.getBoundingClientRect();
  return [left + width / 2, bottom - 4];
};

/**
 * Lays ropes between the letter and the words in the water. A rope can start at either end, by
 * dragging, by a tap at each end, or with the arrow keys on a gap.
 */
export function createTying(o: {
  desk: HTMLElement;
  letter: GapLetter;
  ropes: Ropes;
  water: HTMLElement;
  words: readonly string[];
  /** `rope` is the one just laid. It belongs to whoever is told. */
  tie(gap: number, word: string, afloat: HTMLElement, rope: Rope): void;
}) {
  const { desk, letter, ropes, water } = o;
  const afloat = o.words.map((word, i) => {
    const plank = document.createElement('button');
    plank.type = 'button';
    plank.className = 'afloat';
    plank.textContent = word;
    // The arrow keys reach these from a gap
    plank.tabIndex = -1;
    plank.style.setProperty('--late', `${-i * 0.7}s`);
    water.append(plank);
    return plank;
  });
  type Start = { gap: number } | { plank: HTMLElement };
  let enabled = false;
  let start: Start | null = null;
  let rope: Rope | null = null;
  let pressedAt: Point = [0, 0];
  let dragging = false;
  let ghost: { rope: Rope; timer: number } | null = null;

  const isFree = (plank: HTMLElement) => !plank.classList.contains('used');
  const isEmpty = (gap: number) => !letter.gaps[gap]?.classList.contains('full');
  const from = (s: Start) => ('gap' in s ? under(letter.anchor(s.gap)) : middle(s.plank));

  function find(target: EventTarget | null): Start | null {
    if (!(target instanceof Element)) return null;
    const plank = target.closest<HTMLElement>('.afloat');
    if (plank && isFree(plank)) return { plank };
    const gap = letter.gaps.findIndex(
      (g, i) => isEmpty(i) && (g.contains(target) || letter.anchor(i).contains(target)),
    );
    return gap < 0 ? null : { gap };
  }
  /** What a rope let go of here would be tied to: near is enough. */
  function near(x: number, y: number, s: Start): Start | null {
    const reach = (e: Element, room: number) => {
      const r = e.getBoundingClientRect();
      const dx = Math.max(r.left - x, 0, x - r.right);
      const dy = Math.max(r.top - y, 0, y - r.bottom);
      const away = Math.hypot(dx, dy);
      return away <= room ? away : Number.POSITIVE_INFINITY;
    };
    const targets: [number, Start][] =
      'gap' in s
        ? afloat.filter(isFree).map((plank) => [reach(plank, 26), { plank }])
        : letter.gaps.flatMap((g, gap) =>
            isEmpty(gap)
              ? [
                  [Math.min(reach(g, 26), reach(letter.anchor(gap), 12)), { gap }] as [
                    number,
                    Start,
                  ],
                ]
              : [],
          );
    const [best] = targets.sort((a, b) => a[0] - b[0]);
    return best && Number.isFinite(best[0]) ? best[1] : null;
  }
  const mark = (s: Start | null) => {
    for (const plank of afloat)
      plank.classList.toggle('aimed', !!s && 'plank' in s && s.plank === plank);
    letter.gaps.forEach((g, i) => {
      g.classList.toggle('aimed', !!s && 'gap' in s && s.gap === i);
    });
  };

  function stopGhost() {
    if (!ghost) return;
    clearInterval(ghost.timer);
    ghost.rope.remove();
    ghost = null;
  }
  function begin(s: Start, to: Point) {
    stopGhost();
    rope?.remove();
    start = s;
    rope = ropes.lay({ thick: 7 });
    rope.hold(() => [from(s), to]);
  }
  function letGo(dropped: boolean) {
    mark(null);
    if (dropped) void rope?.drop();
    else rope?.remove();
    rope = null;
    start = null;
    dragging = false;
  }
  function finish(a: Start, b: Start) {
    const gap = 'gap' in a ? a.gap : 'gap' in b ? b.gap : -1;
    const plank = 'plank' in a ? a.plank : 'plank' in b ? b.plank : null;
    const laid = rope;
    if (gap < 0 || !plank || !laid) return;
    laid.hold(() => [under(letter.anchor(gap)), middle(plank)]);
    mark(null);
    rope = null;
    start = null;
    dragging = false;
    o.tie(gap, plank.textContent ?? '', plank, laid);
  }

  const down = (e: PointerEvent) => {
    if (!enabled || !e.isPrimary) return;
    const found = find(e.target);
    // A tap at the other end of a rope that is waiting
    if (start && !dragging) {
      const end = found && 'gap' in found !== 'gap' in start ? found : null;
      if (end) {
        e.preventDefault();
        finish(start, end);
        return;
      }
      letGo(true);
    }
    if (!found) return;
    sound.unlock();
    sound.paper();
    pressedAt = [e.clientX, e.clientY];
    dragging = true;
    begin(found, pressedAt);
  };
  const move = (e: PointerEvent) => {
    if (!start || !rope || !e.isPrimary) return;
    const s = start;
    rope.hold(() => [from(s), [e.clientX, e.clientY]]);
    mark(near(e.clientX, e.clientY, s));
  };
  const up = (e: PointerEvent) => {
    if (!start || !dragging || !e.isPrimary) return;
    const end = near(e.clientX, e.clientY, start);
    if (end) finish(start, end);
    // A tap leaves the rope in the hand
    else if (Math.hypot(e.clientX - pressedAt[0], e.clientY - pressedAt[1]) < 9) dragging = false;
    else {
      sound.splash();
      letGo(true);
    }
  };
  const cancel = () => start && letGo(false);
  desk.addEventListener('pointerdown', down);
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', cancel);

  const keys = (e: KeyboardEvent) => {
    const gap = letter.gaps.indexOf(e.target as HTMLElement);
    if (!enabled || gap < 0 || !isEmpty(gap)) return;
    const free = afloat.filter(isFree);
    const now = free.findIndex((p) => p.classList.contains('aimed'));
    const way = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    const next =
      way !== undefined
        ? free[(now + way + free.length + (now < 0 && way < 0 ? 1 : 0)) % free.length]
        : (e.key === 'Enter' || e.key === ' ') && now < 0
          ? free[0]
          : null;
    if (next) {
      e.preventDefault();
      sound.unlock();
      sound.glance();
      begin({ gap }, middle(next));
      mark({ plank: next });
      rope?.hold(() => [under(letter.anchor(gap)), middle(next)]);
      heard.textContent = next.textContent;
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      finish({ gap }, { plank: free[now] as HTMLElement });
    } else if (e.key === 'Escape') letGo(false);
  };
  const heard = document.createElement('span');
  heard.className = 'for-screen-readers';
  heard.setAttribute('aria-live', 'polite');
  water.append(heard);
  letter.element.addEventListener('keydown', keys);
  const left = (e: FocusEvent) => {
    if (start && !dragging && letter.gaps.includes(e.target as HTMLElement)) letGo(false);
  };
  letter.element.addEventListener('focusout', left);

  return {
    enable(on: boolean) {
      enabled = on;
      desk.classList.toggle('tying', on);
      if (!on) cancel();
    },
    /** A pale rope goes from the letter to the water and back, until the player lays one. */
    demonstrate() {
      const gap = letter.gaps.findIndex((_, i) => isEmpty(i));
      if (gap < 0 || ghost) return;
      const pale = ropes.lay({ thick: 7, className: 'ghost' });
      const began = performance.now();
      const show = () => {
        const a = under(letter.anchor(gap));
        const { left, top, width, height } = water.getBoundingClientRect();
        const b: Point = [left + width * 0.42, top + height * 0.3];
        const t = ((performance.now() - began) / 2400) % 1;
        const k = isCalm() ? 1 : Math.min(1, t * 1.7) ** 2 * (3 - 2 * Math.min(1, t * 1.7));
        pale.hold(() => [a, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]]);
      };
      show();
      ghost = { rope: pale, timer: window.setInterval(show, 40) };
    },
    /** Shows where to look, without saying which word. */
    wiggle(target: HTMLElement) {
      target.classList.remove('wiggle');
      void target.offsetWidth;
      target.classList.add('wiggle');
    },
    plank: (word: string) => afloat.find((p) => p.textContent === word),
    destroy() {
      stopGhost();
      cancel();
      desk.classList.remove('tying');
      desk.removeEventListener('pointerdown', down);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', cancel);
    },
  };
}
