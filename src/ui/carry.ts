import { sound } from '../audio/sound';
import { isCalm, landed } from './motion';
import type { Point } from './rope';
import { middle } from './tying';

/** How far from a place a word can be let go of. */
const NEAR = 24;
/** A pointer that moved less than this was a tap. */
const TAP = 9;

/**
 * One word that can be carried to one of several places: by dragging it, by a tap on both, or
 * with Enter on both. `spots` is where it comes to rest on each place.
 */
export function createCarry(o: {
  item: HTMLButtonElement;
  targets: readonly HTMLButtonElement[];
  spots: readonly HTMLElement[];
  /** Its size there. */
  small?: number;
  drop(target: number): void;
}) {
  const { item, targets, spots, small = 0.74 } = o;
  let enabled = false;
  let pressedAt: Point | null = null;
  let dragged = false;
  /** How far it is from its own place. */
  let away: Point = [0, 0];
  let ghosts = 0;

  function move(to: Point, size = 1) {
    away = to;
    item.style.transform = `translate(${to[0]}px, ${to[1]}px)${size < 1 ? ` scale(${size})` : ''}`;
  }
  const hold = (on: boolean) => item.setAttribute('aria-pressed', String(on));
  const aim = (target: number) => {
    for (const [i, t] of targets.entries()) t.classList.toggle('aimed', i === target);
  };
  /** The nearest place under or beside this point. */
  function near(x: number, y: number): number {
    const reach = targets.map((t) => {
      const r = t.getBoundingClientRect();
      return Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
    });
    const best = Math.min(...reach);
    return best <= NEAR ? reach.indexOf(best) : -1;
  }
  function stopShowing() {
    clearInterval(ghosts);
    item.parentElement?.querySelector('.ghost')?.remove();
  }
  async function home() {
    item.classList.add('gliding');
    move([0, 0]);
    await landed(item);
    item.classList.remove('gliding');
  }
  function put(target: number) {
    const spot = spots[target];
    if (!enabled || !spot) return;
    enabled = false;
    stopShowing();
    hold(false);
    aim(-1);
    const [from, to] = [middle(item), middle(spot)];
    item.classList.add('gliding');
    move([away[0] + to[0] - from[0], away[1] + to[1] - from[1]], small);
    o.drop(target);
  }

  item.addEventListener('pointerdown', (e) => {
    dragged = false;
    if (!enabled || !e.isPrimary) return;
    sound.unlock();
    sound.leaf();
    stopShowing();
    pressedAt = [e.clientX, e.clientY];
    item.setPointerCapture(e.pointerId);
  });
  item.addEventListener('pointermove', (e) => {
    if (!enabled || !pressedAt || !e.isPrimary) return;
    const by: Point = [e.clientX - pressedAt[0], e.clientY - pressedAt[1]];
    dragged ||= Math.hypot(...by) >= TAP;
    if (!dragged) return;
    hold(true);
    move(by);
    aim(near(e.clientX, e.clientY));
  });
  const letGo = (e: PointerEvent, target: number) => {
    if (!pressedAt || !e.isPrimary) return;
    pressedAt = null;
    if (!dragged) return;
    if (target >= 0) put(target);
    else {
      hold(false);
      aim(-1);
      void home();
    }
  };
  item.addEventListener('pointerup', (e) => letGo(e, near(e.clientX, e.clientY)));
  item.addEventListener('pointercancel', (e) => letGo(e, -1));
  item.addEventListener('click', () => {
    // The end of a drag is a click too
    if (!enabled || dragged) return;
    stopShowing();
    hold(item.getAttribute('aria-pressed') !== 'true');
  });
  for (const [i, target] of targets.entries()) target.addEventListener('click', () => put(i));

  hold(false);
  return {
    enable(on: boolean) {
      enabled = on;
      item.disabled = !on;
      for (const target of targets) target.disabled = !on;
      if (!on) stopShowing();
    },
    /** It goes back to where it was picked up. */
    home,
    /** Shows again and again that it can be carried, to each place in turn, until it is touched. */
    demonstrate() {
      let turn = 0;
      const show = () => {
        const spot = spots[turn++ % spots.length];
        // Less motion can be switched on at any time
        if (!spot || document.hidden || isCalm()) return;
        const ghost = item.cloneNode(true) as HTMLElement;
        ghost.classList.add('ghost');
        ghost.setAttribute('aria-hidden', 'true');
        ghost.tabIndex = -1;
        item.after(ghost);
        const [from, to] = [middle(item), middle(spot)];
        const there = `translate(${to[0] - from[0]}px, ${to[1] - from[1]}px) scale(${small})`;
        const moving = ghost.animate(
          [
            { transform: 'none', opacity: 0 },
            { opacity: 0.8, offset: 0.15 },
            { transform: there, opacity: 0.8, offset: 0.75 },
            { transform: there, opacity: 0 },
          ],
          { duration: 1700, easing: 'ease-in-out' },
        );
        moving.onfinish = () => ghost.remove();
      };
      show();
      ghosts = window.setInterval(show, 2600);
    },
  };
}
