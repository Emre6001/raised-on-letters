import content from '../../content/night4.json';
import { sound } from '../audio/sound';
import { makeRng, pick } from '../nlp/rng';
import { type Mail, TRAYS } from '../rules/mail';
import { type N4Action, type N4Event, night4, STEPS4 } from '../rules/night4';
import { createCarry } from '../ui/carry';
import { button, make } from '../ui/element';
import { beginning, outside, written } from '../ui/email';
import { wait } from '../ui/motion';
import { showPage } from '../ui/old-letter';
import type { Room } from '../ui/room';
import type { Actor } from './night1';
import { createScene } from './scene';

const text = content.messages;
const { labels } = content;

export type Night4 = {
  room: Room;
  actor: Actor;
  seed: number;
  mails: readonly Mail[];
  /** The step to begin with, and what to call when a new one begins. */
  step: number;
  save(step: number): void;
  oldLetter(): HTMLElement;
  finish(): void;
};

/** Plays the night at the customs office. Resolves when the player leaves its last page. */
export async function runNight4(o: Night4): Promise<void> {
  const { room, actor } = o;
  const { puppet, voice } = actor;
  const { desk } = room;
  const rng = makeRng(o.seed);
  const rules = night4(o.mails);
  const { six } = rules;
  let state = rules.start(STEPS4[o.step] ?? 'sort');
  let asked = 0;

  const send = (action: N4Action): N4Event[] => {
    const result = rules.act(state, action);
    state = result.state;
    return result.events;
  };
  const subjects = six.flatMap((mail) => mail.subject.match(/\p{L}{4,}/gu) ?? []);
  const say = (word = pick(subjects, rng) ?? '') => {
    room.speak(word, voice, puppet);
    return word;
  };
  const scene = createScene({ room, actor, name: 'night4', say, talk: () => void say() });
  const { foot, isBusy, setBusy, see } = scene;

  function newStep() {
    asked = 0;
    scene.clear('.letters');
    const step = STEPS4.indexOf(state.step);
    if (step >= 0) o.save(step);
  }

  // The player sorts six emails, without any help from a machine

  async function sortMail() {
    newStep();
    const letters = make('div', 'letters', desk);
    // The keyboard comes to the email first, then to the trays
    foot.before(letters);
    const host = make('div', 'trays', foot);
    const trays = TRAYS.map((tray) => {
      const box = button(host, '', () => {}, 'tray');
      const spot = make('span', 'heap', box);
      make('strong', '', box, labels.trays[tray]);
      make('span', 'kind', box, labels.kinds[tray]);
      return { tray, box, spot, count: make('span', 'count', box) };
    });
    const row = make('div', 'row', foot);
    const back = button(row, labels.back, () => void takeBack());
    const hintButton = button(row, labels.hint, () => {
      const { level } = rules.hint(state, asked++);
      room.message([text.hintSort1, text.hintSort2, text.hintSort3][level - 1] as string);
    });
    let finished = () => {};
    const sure = new Promise<void>((done) => {
      finished = done;
    });
    const doneButton = button(row, labels.done, () => finished(), 'main');

    function show(): HTMLButtonElement | null {
      asked = 0;
      letters.replaceChildren();
      for (const { tray, spot, count } of trays) {
        const there = state.yours.filter((t) => t === tray).length;
        spot.style.setProperty('--there', String(there));
        count.textContent = there ? String(there) : '';
      }
      const mail = six[state.yours.length];
      doneButton.hidden = !!mail;
      if (!mail) {
        scene.controls = (on) => {
          back.disabled = !on;
          hintButton.disabled = true;
        };
        room.message(text.last);
        return null;
      }
      const item = button(letters, '', () => {}, 'mail unfold');
      outside(item, mail);
      make('span', 'first', item, beginning(mail.text));
      const read = button(letters, labels.read, () => {
        void showPage(room.root, mail.subject, mail.subject, written(mail));
      });
      const carry = createCarry({
        item,
        targets: trays.map(({ box }) => box),
        spots: trays.map(({ spot }) => spot),
        small: 0.16,
        drop: (target) => void put(target),
      });
      scene.controls = (on) => {
        carry.enable(on);
        read.disabled = !on;
        hintButton.disabled = !on;
        back.disabled = !on || !state.yours.length;
      };
      if (!state.yours.length) carry.demonstrate();
      return item;
    }
    async function put(target: number) {
      const chosen = trays[target];
      if (!chosen) return;
      setBusy(true);
      see(chosen.box);
      send({ type: 'put', tray: chosen.tray });
      await wait(300);
      sound.tray();
      const next = show();
      await wait(250);
      setBusy(false);
      room.offerFocus(next ?? doneButton);
    }
    async function takeBack() {
      if (isBusy()) return;
      setBusy(true);
      send({ type: 'takeBack' });
      sound.leaf();
      const again = show();
      room.message(text.sort);
      await wait(250);
      setBusy(false);
      if (again) room.offerFocus(again);
    }

    show();
    room.message(text.arrive);
    setBusy(false);
    // Nobody has to wait for it: the first email can be put away while it is still there
    void room.read().then(() => {
      if (state.step === 'sort' && !state.passed && !asked) room.message(text.sort);
    });
    await sure;
    send({ type: 'continue' });
  }

  async function teach() {
    newStep();
  }

  await puppet.setPlace('floor');
  if (state.step === 'sort') await sortMail();
  if (state.step === 'teach') await teach();
}
