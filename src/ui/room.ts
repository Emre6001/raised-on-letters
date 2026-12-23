import { sound, type Voice } from '../audio/sound';
import type { Puppet } from '../creature/puppet';
import { createStage, type Stage } from '../engraving/stage';
import { wait } from './motion';
import { readingTime } from './reading';

const make = <T extends keyof HTMLElementTagNameMap>(
  tag: T,
  className: string,
  parent: HTMLElement,
): HTMLElementTagNameMap[T] => {
  const element = document.createElement(tag);
  element.className = className;
  parent.append(element);
  return element;
};

export type Room = {
  root: HTMLElement;
  desk: HTMLElement;
  /** The row with the message, where buttons can be added. */
  top: HTMLElement;
  /** Where the creature stands. */
  corner: HTMLElement;
  stage: Stage;
  message(text: string): void;
  /** Resolves once the message has been up long enough to read. */
  read(): Promise<void>;
  /** The creature says something out loud, in its bubble. */
  speak(text: string, voice: Voice, puppet: Puppet): void;
  /** A sound in the bubble that is not speech, like a yawn. */
  bubble(text: string, ms: number): void;
  dawn(on: boolean): void;
  /** Moves the keyboard's place, but only for people who are using the keyboard. */
  offerFocus(element: HTMLElement): void;
  onPoke(fn: () => void): void;
};

/** The page a scene happens in: still background, engraved creature, one line of text on top. */
export async function createRoom(root: HTMLElement, backdrop: HTMLCanvasElement): Promise<Room> {
  root.classList.add('game');
  backdrop.className = 'backdrop';
  backdrop.setAttribute('aria-hidden', 'true');
  root.replaceChildren(backdrop);
  const stage = await createStage(root);

  const desk = make('div', 'desk', root);
  const top = make('div', 'top', desk);
  const message = make('p', 'message', top);
  message.setAttribute('role', 'status');
  const corner = make('div', 'corner', desk);
  const poke = make('button', 'poke', corner);
  poke.type = 'button';
  poke.setAttribute('aria-label', 'The creature. Press to make it talk.');
  const says = make('div', 'says', corner);
  says.setAttribute('aria-live', 'polite');

  let keyboard = false;
  addEventListener('keydown', () => {
    keyboard = true;
  });
  addEventListener('pointerdown', () => {
    keyboard = false;
  });

  let shown = '';
  let shownAt = 0;
  let quiet = 0;
  const bubble = (text: string, ms: number) => {
    says.textContent = text;
    says.classList.add('on');
    clearTimeout(quiet);
    quiet = window.setTimeout(() => says.classList.remove('on'), ms);
  };

  return {
    root,
    desk,
    top,
    corner,
    stage,
    read: () => wait(Math.max(0, shownAt + readingTime(shown) - performance.now())),
    message(text) {
      if (text !== shown) shownAt = performance.now();
      shown = text;
      message.textContent = text;
    },
    speak(text, voice, puppet) {
      bubble(text, sound.speak(text, voice, (open) => puppet.chew(open)) + 1500);
    },
    bubble,
    dawn(on) {
      root.classList.toggle('dawn', on);
    },
    offerFocus(element) {
      if (keyboard) element.focus();
    },
    onPoke(fn) {
      poke.onclick = () => {
        sound.unlock();
        fn();
      };
    },
  };
}
