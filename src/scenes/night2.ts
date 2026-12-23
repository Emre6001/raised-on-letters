import content from '../../content/night2.json';
import notebook from '../../content/notebook.json';
import { sound } from '../audio/sound';
import { showHabit } from '../creature/habits';
import { makeRng } from '../nlp/rng';
import {
  act2,
  brokenPairs,
  hint2,
  holesOf,
  letterText,
  murmur,
  type N2Action,
  type N2Event,
  STEPS,
  seen,
  showcase,
  startNight2,
  wordsBefore,
} from '../rules/night2';
import { dials } from '../rules/quirks';
import { bold } from '../ui/bold';
import { createDial, type Dial } from '../ui/dial';
import { createGapLetter, type GapLetter } from '../ui/gaps';
import { landed, wait } from '../ui/motion';
import { openNotebook } from '../ui/notebook';
import type { Room } from '../ui/room';
import { createRopes, type Point } from '../ui/rope';
import { createTying, under } from '../ui/tying';
import type { Sea } from './harbour';
import type { Actor } from './night1';

const text = content.messages;
const labels = content.labels;
const fill = (message: string, values: Record<string, string | number>) =>
  message.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));
const wordCount = (n: number) => fill(n === 1 ? labels.word : labels.words, { n });
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
/** How thick a rope is, for how often its two words were read together. */
const thickness = (count: number) => 3 + Math.min(count, 8) * 1.3;
const QUIET_MS = 14_000;

export type Night2 = {
  room: Room;
  actor: Actor;
  sea: Sea;
  seed: number;
  /** The step to begin with, and what to call when a new one begins. */
  step: number;
  save(step: number): void;
  /** Its best line is chosen, so the night counts from here. */
  finish(bestLine: string): void;
  /** A small picture of the creature for its postcards. */
  stamp(): HTMLCanvasElement;
};

/** Plays the night at the harbour. Resolves when the player leaves its last page. */
export async function runNight2(o: Night2): Promise<void> {
  const { room, actor } = o;
  const { puppet, voice, quirk, about } = actor;
  const { desk } = room;
  const { sea } = o;
  const rng = makeRng(o.seed);
  let state = startNight2({
    dials: dials(quirk),
    about,
    seed: o.seed,
    step: STEPS[o.step] ?? 'ropes',
  });
  let busy = true;
  let asked = 0;
  let lastSound = performance.now();
  let quietMoments = 0;
  let showHint = () => {};

  desk.classList.add('night2');
  const ropes = createRopes(desk);
  const foot = document.createElement('div');
  desk.append(foot);

  const button = (label: string, main: boolean, press: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (main) b.className = 'main';
    b.addEventListener('click', () => {
      sound.unlock();
      press();
    });
    foot.append(b);
    return b;
  };
  const send = (action: N2Action): N2Event[] => {
    const result = act2(state, action);
    state = result.state;
    return result.events;
  };
  const has = (events: N2Event[], type: N2Event['type']) => events.find((e) => e.type === type);
  let controls: (on: boolean) => void = () => {};
  const setBusy = (on: boolean) => {
    busy = on;
    desk.dataset.busy = on ? 'yes' : 'no';
    controls(!on);
    lastSound = performance.now();
  };
  const see = (e: Element) => {
    const { left, top, width, height } = e.getBoundingClientRect();
    puppet.lookAt(left + width / 2, top + height / 2);
  };
  const talk = () => {
    lastSound = performance.now();
    room.speak(murmur(state, rng), voice, puppet);
  };
  const say = (word = murmur(state, rng).split(' ')[0] ?? '') => {
    room.speak(word, voice, puppet);
    return word;
  };

  /** A button that ends the step. Resolves when it is pressed. */
  function goOn(label: string): Promise<void> {
    return new Promise((done) => {
      const b = button(label, true, () => {
        send({ type: 'continue' });
        done();
      });
      room.offerFocus(b);
    });
  }
  function newStep() {
    asked = 0;
    ropes.clear();
    foot.replaceChildren();
    foot.className = 'foot';
    desk.querySelector('.sheet, .postcards')?.remove();
    const step = STEPS.indexOf(state.step as (typeof STEPS)[number]);
    if (step >= 0) o.save(step);
  }

  // The first letter: the player ties the words

  async function tieRopes() {
    newStep();
    foot.className = 'foot quay';
    const holes = holesOf(state);
    const letter = createGapLetter(desk, letterText(state.step), holes, (before) =>
      fill(labels.gap, { before }),
    );
    const water = document.createElement('div');
    water.className = 'water';
    foot.append(water);
    const hintButton = button(labels.hint, false, () => showHint());
    let finished = () => {};
    const allTied = new Promise<void>((done) => {
      finished = done;
    });
    const before = (gap: number) => letter.anchor(gap).textContent ?? '';

    const tying = createTying({
      desk,
      letter,
      ropes,
      water,
      words: content.loose,
      async tie(gap, word, plank, rope) {
        setBusy(true);
        see(plank);
        const events = send({ type: 'rope', hole: gap, word });
        const pair = `${before(gap).toLowerCase()} ${word}`;
        const roped = has(events, 'roped');
        await wait(160);
        if (!roped) {
          if (has(events, 'ropeSlipped')) room.message(fill(text.slips, { pair }));
          puppet.setMood('confused');
          sound.splash();
          await rope.drop();
          await wait(250);
          puppet.setMood('awake');
          setBusy(false);
          return;
        }
        asked = 0;
        const count = roped.count ?? 1;
        rope.remove();
        const strong = ropes.lay({ thick: thickness(count) });
        const middle = (): Point => {
          const { left, top, width, height } = plank.getBoundingClientRect();
          return [left + width / 2, top + height / 2];
        };
        strong.hold(() => [under(letter.anchor(gap)), middle()]);
        strong.tighten();
        sound.strain(count);
        await wait(520);
        // The rope pulls the word out of the water and into its place
        const goal = (letter.gaps[gap] as HTMLElement).getBoundingClientRect();
        const [x, y] = middle();
        plank.classList.add('used');
        plank.style.transform = `translate(${goal.left + goal.width / 2 - x}px, ${goal.top + goal.height / 2 - y}px)`;
        sound.haul();
        const until = performance.now() + 620;
        while (performance.now() < until) {
          strong.hold(() => [under(letter.anchor(gap)), middle()]);
          await wait(16);
        }
        strong.remove();
        plank.style.visibility = 'hidden';
        letter.write(gap, word);
        sound.knock();
        moor(letter, gap, letter.anchor(gap), count);
        puppet.bounce('gulp');
        say(word);
        room.message(fill(text.holds, { pair, times: times(count) }));
        if (has(events, 'passed')) finished();
        else setBusy(false);
      },
    });
    controls = (on) => {
      tying.enable(on);
      hintButton.disabled = !on;
    };
    showHint = () => {
      const h = hint2(state, asked++);
      const gap = h.hole ?? 0;
      const box = letter.gaps[gap] as HTMLElement;
      tying.wiggle(box);
      see(box);
      const values = { before: before(gap) };
      if (h.level === 1) room.message(fill(text.hintRopes1, values));
      else if (h.level === 2) {
        const never = content.loose.filter(
          (w) => !state.filled.includes(w) && !seen(before(gap), w),
        );
        room.message(fill(text.hintRopes2, { ...values, count: never.length }));
      } else {
        const word = h.word ?? '';
        const plank = tying.plank(word);
        if (plank) tying.wiggle(plank);
        room.message(
          fill(text.hintRopes3, { ...values, word, times: times(seen(before(gap), word)) }),
        );
      }
    };
    room.message(fill(text.ropes, { before: before(0) }));
    setBusy(true);
    await Promise.all([wait(700), landed(letter.element)]);
    setBusy(false);
    tying.demonstrate();
    await allTied;
    await room.read();
    room.message(text.ropesDone);
    puppet.setMood('proud');
    sound.tune(2);
    hintButton.remove();
    const next = goOn(labels.next);
    desk.dataset.busy = 'no';
    await next;
    puppet.setMood('awake');
    tying.destroy();
  }

  /** The short rope that stays under two words, as thick as the pair is common. */
  function moor(letter: GapLetter, gap: number, first: Element, count: number, limp = false) {
    const box = letter.gaps[gap] as HTMLElement;
    const thick = (limp ? 3 : thickness(count)) * (innerWidth > 800 ? 0.8 : 0.5);
    const rope = ropes.lay({ thick, sag: limp ? 9 : 4, className: limp ? 'limp' : 'moored' });
    // Between two lines of text, so that it covers neither
    const below = (e: Element): Point => [under(e)[0], under(e)[1] + thick / 2 + 1];
    rope.hold(() => {
      const a = below(first);
      const b = below(box);
      // No rope reaches from one line to the next, so it starts at the gap's own line
      if (Math.abs(a[1] - b[1]) > 14) a.splice(0, 2, box.getBoundingClientRect().left - 14, b[1]);
      return limp ? [a, [a[0] + 18, a[1] + 1]] : [a, [b[0], a[1]]];
    });
  }

  // The next two letters: it writes, the player sets how far it looks back

  async function repair(fresh: boolean) {
    newStep();
    const holes = holesOf(state);
    const letter = createGapLetter(desk, letterText(state.step), holes);
    const preview = showcase(state);
    const lightFor = (gap: number) => {
      const at = holes[gap]?.at ?? 0;
      const from = Math.max(0, at - state.memory);
      letter.light(Array.from({ length: at - from }, (_, i) => from + i));
    };
    let next: HTMLButtonElement | null = null;
    let writes = 0;
    let leave = () => {};
    const left = new Promise<void>((done) => {
      leave = done;
    });
    /** The way on is there exactly as long as the letter is solved. */
    const offerNext = () => {
      writeButton.classList.toggle('main', !state.passed);
      if (state.passed && !next) {
        next = button(fresh ? labels.intoStorm : labels.next, true, () => {
          send({ type: 'continue' });
          leave();
        });
      } else if (!state.passed && next) {
        next.remove();
        next = null;
      }
    };
    const forget = () => {
      ropes.clear();
      letter.clear();
      puppet.setMood('awake');
    };
    const dial: Dial = createDial({
      label: labels.memory,
      range: state.dials.memory,
      step: 1,
      value: state.memory,
      say: wordCount,
      change(value) {
        send({ type: 'memory', value });
        sound.glance();
        forget();
        offerNext();
        lightFor(preview);
        see(letter.gaps[preview] as HTMLElement);
      },
    });
    foot.append(dial.element);
    const hintButton = button(labels.hint, false, () => showHint());
    const writeButton = button(labels.write, true, () => void write());
    controls = (on) => {
      dial.enable(on);
      hintButton.disabled = writeButton.disabled = !on;
      if (next) next.disabled = !on;
    };
    showHint = () => {
      const h = hint2(state, asked++);
      dial.wiggle();
      const lines = fresh
        ? [text.hintFresh1, text.hintFresh2, text.hintFresh3]
        : [text.hintEaten1, text.hintEaten2, text.hintEaten3];
      room.message(fill(lines[h.level - 1] as string, { memory: wordCount(h.memory ?? 0) }));
    };

    async function write() {
      if (busy) return;
      setBusy(true);
      forget();
      const events = send({ type: 'read' });
      let stops = 0;
      // Watched once, the rest can go faster
      const quick = writes++ > 0;
      for (const e of events) {
        if (e.hole === undefined) continue;
        const gap = e.hole;
        const box = letter.gaps[gap] as HTMLElement;
        lightFor(gap);
        see(box);
        sound.crumb();
        await wait(quick || stops > 1 ? 220 : 430);
        const first = letter.at(Math.max(0, (holes[gap]?.at ?? 1) - state.memory));
        const near = letter.anchor(gap);
        const reach = Math.abs(under(first)[1] - under(box)[1]) < 12 ? first : near;
        if (e.type === 'filled') {
          const word = state.filled[gap] ?? '';
          moor(letter, gap, reach, seen(wordsBefore(state, gap).at(-1) ?? '', word));
          letter.write(gap, word);
          puppet.bounce('gulp');
          sound.gulp(gap * 2);
        } else {
          stops++;
          letter.write(gap, '', 'stuck');
          moor(letter, gap, near, 0, true);
          puppet.setMood('confused');
          sound.snap();
        }
        await wait(quick || stops > 1 ? 130 : 270);
      }
      letter.light([]);
      holes.forEach(({ answer }, i) => {
        const word = state.filled[i] ?? '';
        if (word) letter.write(i, word, word === answer ? 'right' : 'wrong');
      });
      const score = state.score ?? 0;
      const values = { score, needed: content.needed };
      const good = fresh ? state.passed : score === holes.length;
      const written = state.filled.filter(Boolean);
      const same = written.length === holes.length && new Set(written).size === 1;
      const stopped = events.filter((e) => e.type === 'deadStop').length === holes.length;
      room.message(
        good
          ? fill(fresh ? text.freshPassed : text.eatenAll, values)
          : !fresh
            ? fill(text.eatenSome, values)
            : stopped
              ? text.freshStops
              : same
                ? fill(text.freshSame, { word: written[0] ?? '' })
                : fill(text.freshSome, values),
      );
      puppet.setMood(good ? 'proud' : stopped ? 'startled' : 'awake');
      if (good) {
        sound.tune(fresh ? 4 : 3);
        say(written.at(-1));
      }
      offerNext();
      setBusy(false);
      room.offerFocus(next ?? writeButton);
    }

    room.message(fresh ? text.fresh : text.eaten);
    setBusy(true);
    sound.paper();
    lightFor(preview);
    await Promise.all([wait(700), landed(letter.element)]);
    setBusy(false);
    await left;
    puppet.setMood('awake');
  }

  // The storm: three postcards that must differ and hold

  async function storm(): Promise<string> {
    newStep();
    const cards = document.createElement('div');
    cards.className = 'postcards';
    desk.append(cards);
    const stormy = () => 0.15 + (state.daring / 2) * 0.85;
    const card = (n: number) => {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'postcard';
      c.disabled = true;
      c.setAttribute('aria-label', fill(labels.empty, { n: n + 1 }));
      const line = document.createElement('span');
      line.className = 'line';
      const picture = o.stamp();
      picture.className = 'stamp';
      picture.setAttribute('aria-hidden', 'true');
      c.append(line, picture);
      cards.append(c);
      return { c, line };
    };
    let written = [0, 1, 2].map(card);
    const dial = createDial({
      label: labels.daring,
      range: state.dials.daring,
      step: 0.1,
      value: state.daring,
      say: (v) => v.toFixed(1),
      change(value) {
        send({ type: 'daring', value });
        sea.storm(stormy());
        sound.glance();
      },
    });
    foot.append(dial.element);
    const hintButton = button(labels.hint, false, () => showHint());
    const writeButton = button(labels.storm, true, () => void write());
    controls = (on) => {
      dial.enable(on);
      hintButton.disabled = writeButton.disabled = !on;
    };
    let kept: (line: string) => void = () => {};
    const chosen = new Promise<string>((done) => {
      kept = done;
    });
    showHint = () => {
      const h = hint2(state, asked++);
      dial.wiggle();
      const line = [text.hintStorm1, text.hintStorm2, text.hintStorm3][h.level - 1] as string;
      room.message(fill(line, { daring: (h.daring ?? 0).toFixed(1) }));
    };

    async function write() {
      if (busy) return;
      setBusy(true);
      cards.replaceChildren();
      written = [0, 1, 2].map(card);
      const events = send({ type: 'write' });
      sound.gust(stormy());
      puppet.setMood(state.daring > 1 ? 'startled' : 'awake');
      for (const [i, { text: line }] of state.cards.entries()) {
        const { c, line: host } = written[i] as (typeof written)[number];
        see(c);
        const broken = brokenPairs(about, line);
        if (!i) room.speak(line, voice, puppet);
        for (const [n, word] of line.split(' ').entries()) {
          const w = document.createElement('span');
          w.textContent = word;
          if (n) host.append(' ');
          if (broken.includes(n)) {
            w.className = 'snapped';
            sound.snap();
          } else sound.crumb();
          host.append(w);
          await wait(70);
        }
        c.setAttribute('aria-label', line);
        await wait(200);
      }
      const snapped = has(events, 'snapped');
      const torn = has(events, 'wrote')?.count ?? 0;
      const passed = has(events, 'passed');
      room.message(
        passed
          ? ([text.stormPassed, text.stormPassedOne, text.stormPassedTwo][torn] ?? text.stormPassed)
          : snapped
            ? fill(text.snapped, { count: snapped.count ?? 0 })
            : text.alike,
      );
      puppet.setMood(passed ? 'proud' : snapped ? 'confused' : 'sleepy');
      if (passed) {
        sound.tune(4);
        writeButton.classList.remove('main');
        for (const [i, { c }] of written.entries()) {
          const line = state.cards[i]?.text ?? '';
          c.disabled = false;
          c.setAttribute('aria-label', fill(labels.keep, { line }));
          c.addEventListener('click', () => {
            if (busy) return;
            setBusy(true);
            sound.thud();
            kept(line);
          });
        }
      } else writeButton.classList.add('main');
      setBusy(false);
      room.offerFocus(passed ? (written[0]?.c as HTMLElement) : writeButton);
    }

    room.message(text.storm);
    setBusy(true);
    sea.storm(stormy());
    sound.gust(stormy());
    await wait(700);
    setBusy(false);
    const line = await chosen;
    send({ type: 'continue' });
    return line;
  }

  // The last page

  function ending(): Promise<void> {
    newStep();
    sea.storm(0);
    foot.remove();
    puppet.setMood('proud');
    room.message('');
    const page = document.createElement('div');
    page.className = 'sheet ending unfold';
    for (const line of [
      fill(text.endMemory, { memory: wordCount(state.memory) }),
      text.endModels,
    ]) {
      page.append(bold(line));
    }
    const leave = document.createElement('button');
    leave.type = 'button';
    leave.className = 'main';
    leave.textContent = labels.leave;
    const book = document.createElement('button');
    book.type = 'button';
    book.textContent = notebook.labels.name;
    book.addEventListener('click', () => void openNotebook(room.root, 2));
    const row = document.createElement('div');
    row.className = 'row';
    row.append(leave, book);
    page.append(row);
    desk.append(page);
    room.offerFocus(leave);
    return new Promise((done) => {
      leave.addEventListener('click', () => {
        page.remove();
        done();
      });
    });
  }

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
    if (quietMoments++ % 2) void showHabit(quirk, puppet, say, () => busy);
    else talk();
  }, 1000);

  await puppet.setPlace('floor');
  if (state.step === 'ropes') await tieRopes();
  if (state.step === 'eaten') await repair(false);
  if (state.step === 'fresh') await repair(true);
  o.finish(await storm());
  busy = true;
  clearInterval(quiet);
  await ending();
  removeEventListener('pointermove', look);
  room.onPoke(() => {});
  ropes.destroy();
  desk.classList.remove('night2');
  delete desk.dataset.busy;
}
