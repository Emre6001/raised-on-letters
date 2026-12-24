import { sound } from '../audio/sound';
import { showHabit } from '../creature/habits';
import { button, make } from '../ui/element';
import type { Room } from '../ui/room';
import { middle } from '../ui/tying';
import type { Actor } from './night1';

const QUIET_MS = 14_000;

/**
 * What the later nights share: a foot with buttons, a sign that the player has to wait, and a
 * creature that can be poked and gets bored.
 */
export function createScene(o: {
  room: Room;
  actor: Actor;
  name: 'night2' | 'night3' | 'night4' | 'extras';
  /** It says a word, its own choice when none is given, and returns it. */
  say(word?: string): string;
  /** It says something longer. */
  talk(): void;
}) {
  const { room } = o;
  const { puppet, quirk } = o.actor;
  const { desk } = room;
  let busy = true;
  let lastSound = performance.now();
  let quietMoments = 0;
  desk.classList.add(o.name);
  const foot = make('div', '', desk);
  foot.addEventListener('click', () => sound.unlock(), true);

  const talk = () => {
    lastSound = performance.now();
    o.talk();
  };
  room.onPoke(() => {
    if (!busy) talk();
  });
  const look = (e: PointerEvent) => {
    if (!busy) puppet.lookAt(e.clientX, e.clientY);
  };
  addEventListener('pointermove', look);
  const quiet = setInterval(() => {
    if (busy || document.hidden || performance.now() - lastSound < QUIET_MS) return;
    lastSound = performance.now();
    // Every other time it shows its quirk instead of talking
    if (quietMoments++ % 2) void showHabit(quirk, puppet, o.say, () => busy);
    else talk();
  }, 1000);

  const scene = {
    foot,
    /** Switches on or off what the player can use in this step. */
    controls: (_on: boolean) => {},
    isBusy: () => busy,
    setBusy(on: boolean) {
      busy = on;
      desk.dataset.busy = on ? 'yes' : 'no';
      scene.controls(!on);
      lastSound = performance.now();
    },
    see: (e: Element) => puppet.lookAt(...middle(e)),
    /** A button that ends the step. Resolves when it is pressed. */
    goOn: (label: string) =>
      new Promise<void>((done) => {
        const press = () => {
          next.remove();
          done();
        };
        const next = button(foot, label, press, 'main');
        room.offerFocus(next);
      }),
    /** Takes away what the last step used. */
    clear(used: string) {
      scene.controls = () => {};
      foot.replaceChildren();
      foot.className = 'foot';
      for (const e of desk.querySelectorAll(used)) e.remove();
    },
    /** The last page: only the creature stays. */
    rest() {
      busy = true;
      clearInterval(quiet);
      foot.remove();
    },
    destroy() {
      removeEventListener('pointermove', look);
      room.onPoke(() => {});
      desk.classList.remove(o.name);
      delete desk.dataset.busy;
    },
  };
  return scene;
}
