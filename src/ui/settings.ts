import creatureContent from '../../content/creature.json';
import content from '../../content/opening.json';
import { CHANNELS, type Channel, type Switches, sound } from '../audio/sound';
import { CARDS, type QuirkCard } from '../rules/quirks';
import { button, make } from './element';
import type { Room } from './room';

const text = content.settings;

export type SettingsState = {
  sound: Switches;
  calm: boolean;
  /** Its quirk card when it can be changed now, or null. */
  card: QuirkCard | null;
  hasCreature: boolean;
  kept: boolean;
  /** What erasing would lose, said before it happens. */
  eraseLine: string;
};

/** The one button in the corner and the sheet behind it. */
export function createSettings(
  room: Room,
  read: () => SettingsState,
  on: {
    sound(channel: Channel, heard: boolean): void;
    calm(calm: boolean): void;
    card(card: QuirkCard): void;
    erase(): void;
  },
) {
  const dialog = make('dialog', 'settings', room.root);
  dialog.setAttribute('aria-label', 'Settings');

  const note = (words: string) => make('p', '', dialog, words);
  const row = () => make('div', 'row', dialog);
  const toggle = (label: string, checked: boolean, change: (on: boolean) => void) => {
    const box = make('label', 'toggle', dialog);
    const input = make('input', '', box);
    input.type = 'checkbox';
    input.checked = checked;
    input.addEventListener('change', () => change(input.checked));
    box.append(label);
  };

  function show() {
    const now = read();
    dialog.replaceChildren();
    for (const c of CHANNELS) toggle(text.sound[c], now.sound[c], (heard) => on.sound(c, heard));
    toggle(text.calm, now.calm, on.calm);
    if (now.card) {
      const cards = make('fieldset', 'cards', dialog);
      make('legend', '', cards, text.quirk);
      for (const id of CARDS) {
        const label = make('label', 'card', cards);
        const input = make('input', '', label);
        input.type = 'radio';
        input.name = 'quirk';
        input.checked = id === now.card;
        input.addEventListener('change', () => on.card(id));
        make('b', '', label, creatureContent.cards[id].name);
      }
    } else if (now.hasCreature) note(text.quirkLater);
    if (!now.kept) note(text.notKept);
    note(text.narrator);
    const licences = make('a', '', dialog, text.licences);
    licences.href = `${import.meta.env.BASE_URL}licences.txt`;
    licences.target = '_blank';
    const end = row();
    button(end, 'Close', () => dialog.close(), 'main');
    button(end, text.eraseAll, askErase);
  }

  function askErase() {
    dialog.replaceChildren();
    note(read().eraseLine);
    const end = row();
    // The safe answer comes first
    button(end, 'Keep it', show, 'main').focus();
    button(end, 'Erase it', () => {
      dialog.close();
      on.erase();
    });
  }

  button(
    room.top,
    'Settings',
    () => {
      sound.unlock();
      show();
      dialog.showModal();
    },
    'settings-button',
  );
}
