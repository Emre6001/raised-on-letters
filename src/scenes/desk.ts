import content from '../../content/desk.json';
import { sound } from '../audio/sound';
import { DESK_ITEMS, type DeskItem } from '../rules/desk';
import type { Mail } from '../rules/mail';
import { bold } from '../ui/bold';
import { button, make } from '../ui/element';
import type { OldLetter } from '../ui/old-letter';
import { postmark } from '../ui/postmark';
import type { Room } from '../ui/room';
import { yourOwnMessage } from './desk-own';
import { howStrict } from './desk-strict';
import { mailFromTurkey } from './desk-turkey';
import type { Actor } from './night1';
import { createScene } from './scene';

const { labels } = content;

export type Desk = {
  room: Room;
  actor: Actor;
  mails: readonly Mail[];
  oldLetter: OldLetter;
  /** Something for the creature to say. */
  babble(): string;
  opened(): readonly DeskItem[];
  open(item: DeskItem): void;
  /** Words of the old letter that can be read now. Gives back the ones that are new. */
  found(words: readonly string[]): string[];
};

/** What an item of the desk works with. */
export type DeskScene = Pick<Desk, 'room' | 'actor' | 'mails' | 'oldLetter' | 'found'> & {
  scene: ReturnType<typeof createScene>;
  /** Clears the page for the next step, and gives the row for its buttons. */
  step(): HTMLElement;
  /** Shows sentences, each after the reading time of the one before. Newer ones take over. */
  tell(...lines: string[]): Promise<void>;
  /** Its last sentence is on the page, so the item counts as opened. */
  opened(): void;
  /** The end of an item, with its last sentences on a paper. Resolves when the player goes on. */
  end(...lines: string[]): Promise<void>;
};

/** Each one resolves when the player goes on from its last page. */
const ITEMS: Record<DeskItem, (o: DeskScene) => Promise<void>> = {
  turkey: mailFromTurkey,
  strict: howStrict,
  own: yourOwnMessage,
};

/** The customs desk: three drawers, in any order and as often as the player likes. */
export async function runDesk(o: Desk): Promise<void> {
  const { room, actor } = o;
  const { puppet, voice } = actor;
  const say = (word = o.babble()) => {
    room.speak(word, voice, puppet);
    return word;
  };
  const scene = createScene({ room, actor, name: 'extras', say, talk: () => void say() });
  const { foot, isBusy, setBusy } = scene;

  /** One step back. Nothing runs while it is not busy, so an item can stop anywhere. */
  let back = () => {};
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && !document.querySelector('dialog[open]')) goBack();
  };
  const goBack = () => {
    if (!isBusy()) back();
  };
  addEventListener('keydown', onKey);

  let turn = 0;
  async function tell(...lines: string[]) {
    const mine = ++turn;
    for (const [i, line] of lines.entries()) {
      if (i) await room.read();
      if (turn !== mine) return;
      room.message(line);
    }
  }

  function step(label: string): HTMLElement {
    // Sentences that are still waiting belong to the last step
    turn++;
    scene.clear('.letters');
    // A letter that can be torn keeps its label outside the page
    for (const tag of document.querySelectorAll('body > .tag')) tag.remove();
    const row = make('div', 'row', foot);
    button(row, label, goBack, 'back');
    return row;
  }

  /** Shows the drawers. Resolves with the one that was opened, or null to leave. */
  async function choose(before?: DeskItem, isNew = false): Promise<DeskItem | null> {
    const drawers = make('div', 'letters drawers', room.desk);
    step(labels.leave);
    foot.before(drawers);
    const chosen = new Promise<DeskItem | null>((done) => {
      back = () => done(null);
      for (const item of DESK_ITEMS) {
        const drawer = button(
          drawers,
          '',
          () => {
            sound.unlock();
            sound.drawer();
            done(item);
          },
          'drawer',
        );
        make('span', 'plate', drawer, content.items[item]);
        if (o.opened().includes(item)) {
          drawer.setAttribute('aria-label', `${content.items[item]} (${labels.opened})`);
          const mark = postmark(item);
          if (isNew && item === before) mark.classList.add('new');
          drawer.append(mark);
        }
        if (item === before) room.offerFocus(drawer);
      }
    });
    if (isNew) sound.mark();
    void tell(content.any);
    setBusy(false);
    return chosen;
  }

  await puppet.setPlace('floor');
  let item = await choose();
  while (item) {
    const now = item;
    const known = o.opened().includes(now);
    await Promise.race([
      ITEMS[now]({
        ...o,
        scene,
        tell,
        step: () => step(labels.back),
        opened: () => o.open(now),
        async end(...lines) {
          step(labels.back).remove();
          if (lines.length) {
            const host = make('div', 'letters', room.desk);
            foot.before(host);
            make('div', 'sheet unfold outcome', host).append(...lines.map(bold));
            room.message('');
          }
          o.open(now);
          setBusy(false);
          await scene.goOn(labels.back);
        },
      }),
      new Promise<void>((done) => {
        back = done;
      }),
    ]);
    puppet.setMood('awake');
    item = await choose(now, !known && o.opened().includes(now));
  }
  removeEventListener('keydown', onKey);
  scene.clear('.letters');
  scene.rest();
  scene.destroy();
}
