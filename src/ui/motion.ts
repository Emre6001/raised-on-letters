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
