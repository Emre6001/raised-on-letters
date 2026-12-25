import content from '../../content/night4.json';
import { sound } from '../audio/sound';
import { makeRng, pick } from '../nlp/rng';
import { type Mail, shared, TRAYS, type Tray, textOf } from '../rules/mail';
import { type N4Action, type N4Event, night4, STEPS4 } from '../rules/night4';
import { createCarry } from '../ui/carry';
import { button, make } from '../ui/element';
import { beginning, outside, written } from '../ui/email';
import { showEnding } from '../ui/ending';
import { fill } from '../ui/fill';
import { wait, wiggle } from '../ui/motion';
import { showPage } from '../ui/old-letter';
import type { Room } from '../ui/room';
import { spitOut, swallow } from '../ui/swallow';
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
  /** What still waits at the customs desk, or nothing. */
  waiting(): string;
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

  /** The next sentence, after the reading time of this one, if the player still needs it. */
  function follow(line: string, needed = () => true) {
    const { step } = state;
    void room.read().then(() => {
      if (state.step === step && needed()) room.message(line);
    });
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
        void showPage(room.root, mail.subject, mail.from, written(mail));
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
    follow(text.sort, () => !state.passed && !asked);
    await sure;
    send({ type: 'continue' });
  }

  // It learns to sort from the sacks it is given, and gets the same six

  async function teach() {
    newStep();
    const sheet = make('div', 'letters results', desk);
    foot.before(sheet);
    const lines = six.map((mail, i) => {
      const line = button(sheet, '', () => explain(i), 'stamped');
      make('span', 'theme', line, mail.subject);
      const yours = state.yours[i];
      if (yours) verdict(make('span', 'yours', line), 'you', yours);
      return { line, its: make('span', 'its', line) };
    });
    function verdict(host: HTMLElement, who: 'you' | 'it', tray: Tray, truth?: Tray) {
      const result = truth ? `, ${tray === truth ? labels.right : labels.wrong}` : '';
      host.textContent = fill(labels[who], { tray: labels.trays[tray] }) + result;
      host.classList.toggle('wrong', !!truth && tray !== truth);
      host.classList.toggle('right', !!truth && tray === truth);
    }
    function explain(i: number) {
      const [mail, it] = [six[i], state.its[i]];
      if (!mail || !it) return;
      const why = document.createElement('p');
      why.textContent = fill(text.decided, { tray: labels.trays[it.tray as Tray] });
      const words = it.reasons.slice(0, 6).map((r) => r.word);
      const truth = fill(text.truth, { kind: labels.one[mail.tray] });
      void showPage(room.root, mail.subject, truth, why, written(mail, words));
    }

    let chosen: string[] = [];
    const host = make('div', 'sacks', foot);
    const sacks = rules.sacks.map(({ id, name, tray, mails }) => {
      const sack = button(
        host,
        '',
        () => {
          if (isBusy()) return;
          sound.unlock();
          sound.sack();
          // A fourth choice takes the place of the oldest
          chosen = chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id].slice(-3);
          see(sack);
          showChosen();
        },
        'sack',
      );
      make('span', 'theme', sack, name);
      make('strong', '', sack, labels.trays[tray]);
      make('span', 'kind', sack, fill(labels.many, { n: mails.length }));
      return { id, sack };
    });
    const row = make('div', 'row', foot);
    const hintButton = button(row, labels.hint, () => {
      const h = rules.hint(state, asked++);
      room.message([text.hintTeach1, text.hintTeach2, text.hintTeach3][h.level - 1] as string);
      if (h.level > 2) for (const { id, sack } of sacks) if (h.sacks?.includes(id)) wiggle(sack);
    });
    const eatButton = button(row, labels.eat, () => void bite(), 'main');
    const showChosen = () => {
      for (const { id, sack } of sacks)
        sack.setAttribute('aria-pressed', String(chosen.includes(id)));
      eatButton.disabled = isBusy() || chosen.length !== 3;
    };
    let finished = () => {};
    const passed = new Promise<void>((done) => {
      finished = done;
    });

    async function bite() {
      if (isBusy() || chosen.length !== 3) return;
      setBusy(true);
      for (const { its } of lines) its.textContent = '';
      const missing = send({ type: 'teach', sacks: chosen }).find((e) => e.type === 'missing');
      const eaten = sacks.filter(({ id }) => chosen.includes(id)).map(({ sack }) => sack);
      puppet.chew(true);
      const going: Animation[] = [];
      for (const sack of eaten) going.push(await swallow(sack, puppet.mouthAt()));
      puppet.chew(false);
      puppet.bounce('swallow');
      // It stamps the six, one after another
      for (const [i, { line, its }] of lines.entries()) {
        const [mail, it] = [six[i], state.its[i]];
        if (!mail || !it) continue;
        see(line);
        await wait(280);
        sound.mark();
        verdict(its, 'it', it.tray as Tray, mail.tray);
        const yours = line.querySelector<HTMLElement>('.yours');
        if (yours) verdict(yours, 'you', state.yours[i] as Tray, mail.tray);
      }
      await wait(400);
      if (state.passed) {
        finished();
        return;
      }
      puppet.setMood('confused');
      room.message(fill(text.never, { kind: labels.one[missing?.tray ?? 'junk'] }));
      for (const g of going) g.cancel();
      await Promise.all(eaten.map((sack) => spitOut(sack, puppet.mouthAt())));
      puppet.setMood('awake');
      setBusy(false);
      room.offerFocus(eatButton);
    }
    scene.controls = (on) => {
      hintButton.disabled = !on;
      for (const { sack } of sacks) sack.disabled = !on;
      for (const { line } of lines) line.disabled = !on || !state.its.length;
      showChosen();
    };
    room.message(text.teach);
    setBusy(false);
    await passed;

    host.classList.add('gone');
    row.remove();
    scene.controls = (on) => {
      for (const { line } of lines) line.disabled = !on;
    };
    puppet.setMood('proud');
    sound.tune(2);
    const [yours, its] = [rules.right(state.yours), rules.right(state.its.map((it) => it.tray))];
    room.message(fill(state.yours.length ? text.score : text.scoreIt, { yours, its }));
    setBusy(false);
    follow(text.press);
    await scene.goOn(labels.next);
    send({ type: 'continue' });
    puppet.setMood('awake');
  }

  // The exam is too good to be true, and the player finds out why

  async function twins() {
    newStep();
    const of = content.exam;
    const sheet = make('div', 'letters exam', desk);
    foot.before(sheet);
    const pile = button(sheet, '', () => {}, 'pile-of-mail');
    pile.disabled = true;
    pile.setAttribute('aria-label', fill(labels.pile, { of }));
    const letters = Array.from({ length: of }, () => make('span', 'letter', pile));
    const scores = make('div', 'scores', sheet);

    /** It ticks its way through the exam, and the score stays under the pile. */
    async function takeExam(name: string): Promise<number> {
      setBusy(true);
      send({ type: 'exam' });
      const score = state.low ?? state.high;
      if (!score) return 0;
      for (const letter of letters) letter.className = 'letter';
      sound.ticks();
      for (const [i, letter] of letters.entries()) {
        letter.classList.add(score.marks[i] ? 'good-one' : 'bad-one');
        if (i % 5 === 4) await wait(90);
      }
      const line = make('p', 'result-line', scores, `${name} `);
      line.style.setProperty('--part', String(score.right / score.of));
      make('strong', '', line, fill(labels.score, { right: score.right, of }));
      await wait(300);
      return score.right;
    }

    /** One exam email, and four from practice. One of them says the same thing. */
    async function match(pair: (typeof rules.pairs)[number]) {
      asked = 0;
      const place = make('div', 'letters', desk);
      foot.before(place);
      const item = button(place, '', () => {}, 'mail unfold');
      make('span', 'from', item, labels.inExam);
      const exam = textOf(pair.exam);
      make('strong', 'subject', item, exam.subject);
      make('span', 'first', item, beginning(exam.text));
      const host = make('div', 'choices', foot);
      const choices = pair.choices.map((copy) => {
        const choice = button(host, '', () => {}, 'choice');
        const mail = textOf(copy);
        make('span', 'from', choice, labels.inPractice);
        make('strong', '', choice, mail.subject);
        make('span', 'first', choice, beginning(mail.text, 90));
        return choice;
      });
      const hintButton = button(make('div', 'row', foot), labels.hint, () => {
        const { level, choice = 0 } = rules.hint(state, asked++);
        const line = [text.hintTwins1, text.hintTwins2, text.hintTwins3][level - 1] as string;
        const twin = pair.choices[choice];
        room.message(fill(line, { subject: twin ? textOf(twin).subject : '' }));
        if (level > 2) wiggle(choices[choice] as HTMLElement);
      });
      let finished = () => {};
      const found = new Promise<void>((done) => {
        finished = done;
      });
      const carry = createCarry({
        item,
        targets: choices,
        spots: choices,
        small: 0.36,
        async drop(target) {
          setBusy(true);
          see(choices[target] as HTMLElement);
          const [event] = send({ type: 'match', choice: target });
          await wait(420);
          if (event?.type === 'twin') {
            finished();
            return;
          }
          puppet.setMood('confused');
          room.message(text.other);
          await wait(500);
          await carry.home();
          puppet.setMood('awake');
          setBusy(false);
          room.offerFocus(item);
        },
      });
      scene.controls = (on) => {
        carry.enable(on);
        hintButton.disabled = !on;
      };
      room.message(text.doubt);
      setBusy(false);
      await found;

      const twin = pair.choices.find((c) => c.mail === pair.exam.mail);
      if (twin) {
        sound.pair();
        const both = document.createElement('div');
        both.className = 'pair';
        const same = shared(pair.exam, twin, o.mails);
        both.append(written(exam, same), written(textOf(twin), same));
        await showPage(room.root, text.twin, text.twin, both);
      }
      scene.controls = () => {};
      place.remove();
      foot.replaceChildren();
    }

    /** String over the pile: an email and its rewrites stay on the same side now. */
    async function tie() {
      const string = button(foot, labels.string, () => {}, 'string');
      await new Promise<void>((done) => {
        const carry = createCarry({
          item: string,
          targets: [pile],
          spots: [pile],
          async drop() {
            setBusy(true);
            see(pile);
            await wait(320);
            send({ type: 'tie' });
            sound.twine();
            string.remove();
            for (const letter of letters) letter.className = 'letter';
            sheet.classList.add('tied');
            await wait(700);
            done();
          },
        });
        scene.controls = carry.enable;
        setBusy(false);
        carry.demonstrate();
        follow(text.tie, () => !state.tied);
      });
      scene.controls = () => {};
    }

    room.message(fill(text.again, { all: o.mails.length * 3 }));
    setBusy(false);
    follow(fill(text.exam, { of }), () => !state.high);
    await scene.goOn(labels.start);
    const high = await takeExam(labels.first);
    puppet.setMood('proud');
    sound.tune(3);
    room.message(fill(text.high, { right: high, of }));
    setBusy(false);
    await scene.goOn(labels.closer);
    puppet.setMood('awake');
    sheet.hidden = true;
    for (const pair of rules.pairs) await match(pair);
    sheet.hidden = false;
    rules.twins.forEach((has, i) => {
      letters[i]?.classList.toggle('twin', has);
    });
    room.message(fill(text.seen, { twins: rules.twins.filter(Boolean).length, of }));
    await tie();
    room.message(text.tied);
    setBusy(false);
    await scene.goOn(labels.start);
    const low = await takeExam(labels.second);
    room.message(fill(text.low, { right: low, of }));
    setBusy(false);
    await scene.goOn(labels.next);
    send({ type: 'continue' });
  }

  function ending(): Promise<void> {
    newStep();
    puppet.setMood('proud');
    room.message('');
    const of = content.exam;
    const [high = 0, low = 0] = [state.high?.right, state.low?.right];
    const leak = fill(text.endLeak, { high, low, of });
    const lines = [text.endPraise, leak, fill(text.endScam, { wrong: of - low, of }), o.waiting()];
    return showEnding(room, 4, lines.filter(Boolean), labels.leave, o.oldLetter());
  }

  await puppet.setPlace('floor');
  if (state.step === 'sort') await sortMail();
  if (state.step === 'teach') await teach();
  if (state.step === 'twins') await twins();
  o.finish();
  scene.rest();
  await ending();
  scene.destroy();
}
