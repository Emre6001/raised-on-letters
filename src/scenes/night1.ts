import content from '../../content/night1.json';
import notebook from '../../content/notebook.json';
import { sound, type Voice } from '../audio/sound';
import { showHabit } from '../creature/habits';
import type { Puppet } from '../creature/puppet';
import { babble, fromNote } from '../creature/speech';
import { cost, findAll } from '../nlp/pieces';
import { makeRng } from '../nlp/rng';
import {
  act,
  goalOf,
  hint,
  isOut,
  letterOf,
  type N1Action,
  type N1Event,
  type Refusal,
  resume,
  savings,
} from '../rules/night1';
import type { Quirk } from '../rules/quirks';
import { bold } from '../ui/bold';
import { createHints } from '../ui/hints';
import { createLetter, type LetterView } from '../ui/letter';
import { openMail } from '../ui/mail';
import { isCalm, wait } from '../ui/motion';
import { openNotebook } from '../ui/notebook';
import { createDawnBar, createPockets } from '../ui/pockets';
import type { Room } from '../ui/room';
import { paintBag } from './counter';

const text = content.messages;
const fill = (message: string, values: Record<string, string | number>) =>
  message.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));

/** After this long without anything happening it says something by itself. */
const QUIET_MS = 13_000;
const SNORE_MS = 4_200;
const LET_IT_EAT = 'Let it eat';
/** Between two old pieces tearing themselves out of a new letter. */
const LOOSE_MS = 160;

export type Actor = {
  puppet: Puppet;
  voice: Voice;
  quirk: Quirk;
  /** What the player wrote about it: its first meal. */
  about: string;
};

export type Progress = { letter: number; pieces: string[]; eaten: string[] };

export type SceneContext = {
  room: Room;
  /** The player's creature. It stays in its bag for the first letters. */
  actor: Actor;
  seed: number;
  /** Where to begin: which letter arrives first and what it has learned before. */
  from: Progress;
  /** Called whenever a new letter is about to arrive. */
  save(progress: Progress): void;
};

/** Plays the first night. Resolves when the player leaves its last page. */
export async function runNight1(
  { room, actor, seed, from, save }: SceneContext,
  hooks: {
    /** The first piece came loose, before the next letter arrives. */
    onFirstBite(): Promise<void>;
    /** The last page is up. */
    onEnd(): void;
  },
): Promise<{ pieces: string[]; eaten: string[] }> {
  const { puppet, voice, quirk, about } = actor;
  const rng = makeRng(seed);
  const hints = createHints();
  const eaten = [...from.eaten];
  let state = resume(from.letter, from.pieces);
  let view: LetterView | null = null;
  /** While something plays out, nothing the player presses changes the rules. */
  let busy = true;
  let lastSound = performance.now();
  let left = false;
  let quietMoments = 0;
  let failedWax = false;
  /** It has put a piece back once, so nobody has to point at the crosses again. */
  let knowsPutBack = false;

  const bag = paintBag();
  bag.className = 'bag';
  room.corner.append(bag);
  const foot = document.createElement('div');
  foot.className = 'foot';
  foot.style.visibility = 'hidden';
  room.desk.append(foot);
  const pockets = createPockets(foot, (piece) => void drop(piece));
  const bar = createDawnBar(foot);
  const button = (label: string, className: string, onPress: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className;
    b.textContent = label;
    b.addEventListener('click', () => {
      sound.unlock();
      onPress();
    });
    foot.append(b);
    return b;
  };
  const hintButton = button('Hint', '', showHint);
  const eatButton = button(LET_IT_EAT, 'main', () => void eat());

  const keep = () => save({ letter: state.index, pieces: state.pieces, eaten });
  const send = (action: N1Action): N1Event[] => {
    const result = act(state, action);
    state = result.state;
    return result.events;
  };
  const has = (events: N1Event[], type: N1Event['type']) => events.some((e) => e.type === type);
  const noted = () => {
    lastSound = performance.now();
  };

  /** No pocket left and still too slow: only putting a piece back helps now. */
  function stuck() {
    const { limit, text: words } = goalOf(state);
    const { pockets: size, locked } = letterOf(state);
    const full = !locked && state.pieces.length >= size;
    return full && limit !== null && cost(words, state.pieces) > limit;
  }
  function show() {
    const letter = letterOf(state);
    const usable = !busy && !letter.locked;
    pockets.show(
      state.pieces.map((piece) => ({ piece, saves: savings(state, piece) })),
      letter.pockets,
      {
        usable,
        locked: letter.locked,
        elsewhere: state.sentBack,
        asking: !knowsPutBack && stuck(),
      },
    );
    const goal = goalOf(state);
    bar.show(cost(goal.text, state.pieces), goal.limit);
    eatButton.textContent = state.sentBack ? text.retry : LET_IT_EAT;
    eatButton.disabled = busy;
    hintButton.disabled = !usable;
    hintButton.hidden = letter.locked;
  }
  function setBusy(on: boolean) {
    busy = on;
    show();
    if (!on) noted();
  }

  // What the creature does

  const say = (word = babble(state.pieces, eaten, rng)) => {
    noted();
    room.speak(word, voice, puppet);
    return word;
  };
  const talk = () => void say();
  const gulp = (i: number) => {
    sound.gulp(i);
    puppet.bounce('gulp');
  };
  const yawn = () => {
    noted();
    sound.yawn();
    room.bubble('aaaawh', 1500);
    puppet.setMood('sleepy');
    puppet.chew(true);
    return wait(1100).then(() => {
      puppet.chew(false);
      puppet.setMood(state.asleep ? 'asleep' : 'awake');
    });
  };
  const snore = () => {
    noted();
    sound.snore();
    room.bubble('zzz', 1500);
  };
  const wake = async () => {
    puppet.setMood('startled');
    puppet.bounce('wake');
    room.speak('oh', voice, puppet);
    room.message(state.sentBack ? text.awakeSealed : text.awake);
    await wait(900);
    puppet.setMood('awake');
  };
  async function swallowPiece(piece: string) {
    puppet.chew(true);
    const count = (await view?.flyTo(piece, puppet.mouthAt, gulp)) ?? 0;
    puppet.chew(false);
    return count;
  }

  // A letter arrives

  /** `leaveMessage`: what was said last stays up until the envelope is cut open. */
  async function nextLetter(leaveMessage = false) {
    busy = true;
    const letter = letterOf(state);
    const again = state.opened.includes(letter.id);
    if (state.phase === 'mail') {
      if (letter.mail && !again) {
        foot.style.visibility = 'hidden';
        if (!leaveMessage) room.message(letter.mail.say);
        // The first envelope and the two special ones take their time, the others are quicker
        const special = letter.id === 'king' || letter.mail.wax || letter.mail.old;
        const react = () => {
          puppet.chew(true);
          setTimeout(() => puppet.chew(false), 450);
        };
        const opening = openMail(room.desk, letter.mail, react, special ? 1 : 0.55);
        const envelope = room.desk.querySelector<HTMLElement>('.envelope');
        if (envelope) room.offerFocus(envelope);
        await opening;
      }
      send({ type: 'open' });
    }
    const unknown = letter.id === 'island';
    view = createLetter(room.desk, {
      text: letter.text,
      mark: letter.locked ? (unknown ? 'Unknown language' : 'Do not tear') : undefined,
      look: state.phase === 'scrap' ? 'scrap' : unknown ? 'old' : undefined,
      onTear: (piece) => void tear(piece),
      onPutBack: (piece) => void drop(piece),
      onLocked: () => {
        if (busy) return;
        for (const e of send({ type: 'tear', text: '' }))
          if (e.type === 'refused') refuse(e.reason);
        if (unknown) room.speak('?', voice, puppet);
      },
      preview,
    });
    view.setLocked(letter.locked);
    sound.paper();
    const scrap = state.phase === 'scrap';
    foot.style.visibility = scrap ? 'hidden' : 'visible';
    room.message(again ? (letter.locked ? text.again : text.back) : letter.say);
    show();
    if (scrap) {
      await nibble();
      return;
    }
    if (again) view.show(state.pieces);
    else if (state.pieces.length) {
      // What it learned before works here too: the old pieces tear themselves loose
      await wait(700);
      view.show(state.pieces);
      puppet.chew(true);
      await Promise.all(
        state.pieces.map(async (piece, i) => {
          await wait(i * LOOSE_MS);
          await view?.flyTo(piece, puppet.mouthAt, gulp);
        }),
      );
      puppet.chew(false);
    }
    setBusy(false);
    room.offerFocus(
      letter.locked ? eatButton : (view.element.querySelector('.words') as HTMLElement),
    );
    if (unknown) room.speak('?', voice, puppet);
  }

  /** Before any lesson, it shows its problem: one letter at a time. */
  async function nibble() {
    busy = false;
    await wait(900);
    if (state.phase !== 'scrap') return;
    const crumbs = [...(view?.element.querySelectorAll('.ch') ?? [])].slice(0, 3);
    for (const crumb of crumbs) {
      if (state.phase !== 'scrap') return;
      crumb.classList.add('now');
      puppet.chew(true);
      sound.crumb();
      await wait(230);
      crumb.classList.replace('now', 'done');
      puppet.chew(false);
      await wait(330);
    }
    for (const crumb of crumbs) crumb.classList.remove('done');
    await room.read();
    if (state.phase !== 'scrap') return;
    room.message(text.help);
    await demonstrate();
  }

  /** Lights up a few letters as a drag would, over and over, until the player tears one off. */
  async function demonstrate() {
    const letters = [...(view?.element.querySelectorAll('.ch') ?? [])];
    const shown = letters.slice(-5);
    const dark = () => {
      for (const l of shown) l.classList.remove('show');
    };
    const dragging = () => letters.some((l) => l.classList.contains('sel'));
    const stop = () => state.phase !== 'scrap' || dragging();
    view?.element.addEventListener('pointerdown', dark);
    while (state.phase === 'scrap') {
      for (const l of shown) {
        if (stop()) break;
        l.classList.add('show');
        if (!isCalm()) await wait(170);
      }
      for (let i = 0; i < 9 && !stop(); i++) await wait(250);
      dark();
      await wait(dragging() ? 900 : 250);
    }
  }

  // What the player does

  function preview(piece: string) {
    const { pockets: size } = letterOf(state);
    const copies = `${piece} ×${findAll(letterOf(state).text, piece).length}`;
    const room = !state.pieces.includes(piece) && state.pieces.length < size;
    const saved = room && state.phase !== 'scrap' ? savings(state, piece) : 0;
    if (state.sentBack && room)
      return fill(saved > 0 ? text.savesThere : text.uselessThere, { piece, saved });
    return saved > 0 ? `${copies}, saves ${saved}` : copies;
  }

  const refusals: Record<Refusal, string | null> = {
    short: text.short,
    absent: text.short,
    known: text.known,
    full: text.full,
    wax: text.wax,
    language: text.language,
    asleep: text.asleep,
    closed: null,
  };
  function refuse(reason: Refusal, piece = '') {
    const message = refusals[reason];
    if (message) room.message(fill(message, { piece }));
    if (reason === 'full') pockets.refuse();
    if (reason === 'asleep') snore();
    else sound.thud();
  }

  async function tear(piece: string) {
    if (busy) return;
    const scrap = state.phase === 'scrap';
    const events = send({ type: 'tear', text: piece });
    for (const e of events) if (e.type === 'refused') refuse(e.reason, piece);
    const tore = events.find((e) => e.type === 'tore');
    if (!tore) return;
    setBusy(true);
    view?.show(scrap ? [tore.piece] : state.pieces);
    await swallowPiece(tore.piece);
    if (scrap) {
      await wait(500);
      view?.remove();
      keep();
      await hooks.onFirstBite();
      await nextLetter();
      return;
    }
    const message = tore.count > 1 ? text.tore : tore.count ? text.toreOnce : text.covered;
    const said = fill(message, { piece: tore.piece, count: tore.count });
    room.message(stuck() ? `${said} ${text.putBack}` : said);
    if (tore.count > 4)
      room.speak(['mmm', 'oh', 'more'][Math.floor(rng() * 3)] ?? 'mmm', voice, puppet);
    if (has(events, 'wokeUp')) await wake();
    setBusy(false);
  }

  async function drop(piece: string) {
    if (busy) return;
    const events = send({ type: 'drop', piece });
    if (!has(events, 'dropped')) return;
    knowsPutBack = true;
    sound.spit();
    view?.show(state.pieces);
    view?.settle(piece);
    show();
    noted();
    const here = findAll(letterOf(state).text, piece).length > 0;
    room.message(fill(here ? text.isBack : text.forgot, { piece }));
    if (has(events, 'wokeUp')) {
      setBusy(true);
      await wake();
      setBusy(false);
    }
  }

  function showHint() {
    if (busy) return;
    noted();
    const swap = hint(state);
    if (!swap) {
      room.message(text.hintNone);
      return;
    }
    sound.glance();
    const level = hints.next(swap);
    view?.wiggle(swap.tear, level !== 'glance');
    if (level === 'glance') room.message(text.hintGlance);
    else if (level === 'nudge') {
      const copies = findAll(letterOf(state).text, swap.tear).length;
      room.message(copies > 1 ? text.hintNudge : text.hintNudgeOnce);
    } else
      room.message(
        fill(swap.drop ? text.hintSwap : text.hintShow, {
          tear: swap.tear,
          drop: swap.drop ?? '',
        }),
      );
  }

  async function eat() {
    if (busy) return;
    const letter = letterOf(state);
    const retrying = state.sentBack;
    const events = send({ type: 'eat' });
    for (const e of events) if (e.type === 'refused') refuse(e.reason);
    if (has(events, 'refused')) return;
    // The rules have decided already. From here on it is only shown.
    busy = true;
    if (retrying) {
      view?.remove();
      await nextLetter();
      return;
    }
    eatButton.disabled = hintButton.disabled = true;
    const choked = has(events, 'choked');
    let open = false;
    await view?.eatLetters(
      (bites) => {
        open = !open;
        puppet.chew(open);
        sound.crumb();
        bar.show(bites, letter.limit, true);
      },
      letter.limit,
      choked ? { upTo: 0.55, pace: 95 } : undefined,
    );
    puppet.chew(false);
    if (choked) await choke(letter.text);
    else if (has(events, 'dawn')) await dawn(letter.id);
    else await passed(letter.id, letter.text, has(events, 'climbedOut'));
  }

  async function dawn(id: string) {
    sound.thud();
    room.dawn(true);
    room.message(text.dawn);
    await yawn();
    snore();
    await room.read();
    room.dawn(false);
    if (id === 'wax') {
      failedWax = true;
      view?.remove();
      await nextLetter();
      return;
    }
    view?.show(state.pieces);
    setBusy(false);
    room.message(text.swap);
    room.offerFocus(view?.element.querySelector('.words') as HTMLElement);
  }

  async function passed(id: string, letter: string, climbedOut: boolean) {
    eaten.push(letter);
    keep();
    puppet.chew(true);
    await view?.swallowInto(puppet.mouthAt);
    puppet.chew(false);
    puppet.bounce('swallow');
    puppet.setMood('proud');
    sound.tune(Math.min(state.index - 1, 4));
    if (climbedOut) {
      view?.remove();
      foot.style.visibility = 'hidden';
      room.message(text.climbed);
      bag.classList.add('gone');
      await puppet.setPlace('floor');
      puppet.setMood('proud');
      say(fromNote(about, quirk, rng));
    } else {
      const passedWax = failedWax ? text.passedAgain : text.passed;
      room.message(id === 'king' ? text.king : passedWax);
      talk();
    }
    // The wax letter earns the word the whole night was about, so nothing comes in between
    if (id === 'wax') await room.read();
    await wait(1500);
    puppet.setMood('awake');
    view?.remove();
    await nextLetter(id !== 'wax');
  }

  async function choke(island: string) {
    puppet.chew(true);
    await view?.swallowInto(puppet.mouthAt, async () => {
      puppet.chew(false);
      puppet.setMood('confused');
      await wait(500);
      for (let i = 0; i < 3; i++) {
        sound.choke();
        puppet.chew(true);
        await wait(110);
        puppet.chew(false);
        await wait(150);
      }
      puppet.chew(true);
      sound.slide();
    });
    puppet.chew(false);
    room.message(text.choked);
    await room.read();
    ending(island);
  }

  // The last page

  let leave = () => {};
  const finished = new Promise<void>((done) => {
    leave = done;
  });

  function ending(island: string) {
    const perWord = (letter: string) =>
      cost(letter, state.pieces) / letter.split(/\s+/).filter(Boolean).length;
    const last = perWord(eaten.at(-1) ?? island).toFixed(1);
    const now = perWord(island).toFixed(1);
    view?.remove();
    foot.style.visibility = 'hidden';
    const page = document.createElement('div');
    page.className = 'sheet ending unfold';
    for (const line of [
      fill(text.endCompare, { last, now, why: Number(now) > Number(last) ? text.endWhy : '' }),
      text.endTokens,
    ]) {
      page.append(bold(line));
    }
    const again = document.createElement('button');
    again.type = 'button';
    again.className = 'main';
    again.textContent = 'Close the counter';
    again.addEventListener('click', () => {
      page.remove();
      leave();
    });
    const book = document.createElement('button');
    book.type = 'button';
    book.textContent = notebook.labels.name;
    book.addEventListener('click', () => void openNotebook(room.root, 1));
    const row = document.createElement('div');
    row.className = 'row';
    row.append(again, book);
    page.append(row);
    room.desk.append(page);
    room.offerFocus(again);
    hooks.onEnd();
  }

  room.onPoke(() => {
    if (left) return;
    if (state.asleep) snore();
    else if (!busy || state.phase === 'mail') talk();
  });
  const look = (e: PointerEvent) => puppet.lookAt(e.clientX, e.clientY);
  addEventListener('pointermove', look);
  const quiet = setInterval(() => {
    if (busy || document.hidden || state.phase !== 'reading') return;
    const silence = performance.now() - lastSound;
    if (state.asleep) {
      if (silence > SNORE_MS) snore();
    } else if (silence > QUIET_MS && state.pieces.length) {
      const { limit, text: letter } = letterOf(state);
      if (limit !== null && cost(letter, state.pieces) > limit) void yawn();
      // Every other time it shows its quirk instead of talking
      else if (quietMoments++ % 2) {
        noted();
        void showHabit(quirk, puppet, say, () => busy || state.asleep);
      } else talk();
    }
  }, 1000);

  const out = isOut(state.index);
  bag.classList.toggle('gone', out);
  await puppet.setPlace(out ? 'floor' : 'bag');
  await nextLetter();
  await finished;
  left = true;
  clearInterval(quiet);
  removeEventListener('pointermove', look);
  foot.remove();
  bag.remove();
  return { pieces: state.pieces, eaten };
}
