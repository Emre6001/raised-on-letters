export const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

const device = matchMedia('(prefers-reduced-motion: reduce)');
let chosen: boolean | null = null;

/** True when the player wants less motion: their choice in the game, or else their device's. */
export const isCalm = () => chosen ?? device.matches;

const mark = () => document.documentElement.classList.toggle('calm', isCalm());

/** Null follows the device again. */
export function setCalm(calm: boolean | null) {
  chosen = calm;
  mark();
}

device.addEventListener('change', mark);
mark();

/**
 * Until something has finished moving into place. On a slow device that starts late, so counting
 * milliseconds is not enough. Never longer than three seconds.
 */
export const landed = (e: HTMLElement) =>
  Promise.race([Promise.allSettled(e.getAnimations().map((a) => a.finished)), wait(3000)]);

/** Shakes it, from the start when it is already shaking. */
export function wiggle(e: HTMLElement) {
  e.classList.remove('wiggle');
  void e.offsetWidth;
  e.classList.add('wiggle');
}
