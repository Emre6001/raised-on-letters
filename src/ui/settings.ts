import creatureContent from '../../content/creature.json';
import content from '../../content/opening.json';
import { CHANNELS, type Channel, type Switches, sound } from '../audio/sound';
import { CARDS, type QuirkCard } from '../rules/quirks';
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
  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'settings-button';
  open.textContent = 'Settings';
  room.top.append(open);
  const dialog = document.createElement('dialog');
  dialog.className = 'settings';
  dialog.setAttribute('aria-label', 'Settings');
  room.root.append(dialog);

  const button = (host: HTMLElement, label: string, press: () => void, main = false) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (main) b.className = 'main';
    b.addEventListener('click', press);
    host.append(b);
    return b;
  };
  const note = (words: string) => {
    const p = document.createElement('p');
    p.textContent = words;
    dialog.append(p);
  };
  const row = () => {
    const r = document.createElement('div');
    r.className = 'row';
    dialog.append(r);
    return r;
  };
  const toggle = (label: string, checked: boolean, change: (on: boolean) => void) => {
    const box = document.createElement('label');
    box.className = 'toggle';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = checked;
    input.addEventListener('change', () => change(input.checked));
    box.append(input, label);
    dialog.append(box);
  };

  function show() {
    const now = read();
    dialog.replaceChildren();
    for (const c of CHANNELS) toggle(text.sound[c], now.sound[c], (heard) => on.sound(c, heard));
    toggle(text.calm, now.calm, on.calm);
    if (now.card) {
      const cards = document.createElement('fieldset');
      cards.className = 'cards';
      const legend = document.createElement('legend');
      legend.textContent = text.quirk;
      cards.append(legend);
      for (const id of CARDS) {
        const label = document.createElement('label');
        label.className = 'card';
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'quirk';
        input.checked = id === now.card;
        input.addEventListener('change', () => on.card(id));
        const name = document.createElement('b');
        name.textContent = creatureContent.cards[id].name;
        label.append(input, name);
        cards.append(label);
      }
      dialog.append(cards);
    } else if (now.hasCreature) note(text.quirkLater);
    if (!now.kept) note(text.notKept);
    note(text.narrator);
    const licences = document.createElement('a');
    licences.href = `${import.meta.env.BASE_URL}licences.txt`;
    licences.target = '_blank';
    licences.textContent = text.licences;
    dialog.append(licences);
    const end = row();
    button(end, 'Close', () => dialog.close(), true);
    button(end, text.eraseAll, askErase);
  }

  function askErase() {
    dialog.replaceChildren();
    note(read().eraseLine);
    const end = row();
    // The safe answer comes first
    button(end, 'Keep it', show, true).focus();
    button(end, 'Erase it', () => {
      dialog.close();
      on.erase();
    });
  }

  open.addEventListener('click', () => {
    sound.unlock();
    show();
    dialog.showModal();
  });
}
