import content from '../../content/night3.json';
import { sound } from '../audio/sound';
import { makeRng, pick } from '../nlp/rng';
import {
  act3,
  calls,
  closeness,
  hint3,
  leans,
  type N3Action,
  type N3Event,
  SHELF_WORDS,
  STEPS3,
  sentence,
  startNight3,
  taught,
} from '../rules/night3';
import { createCarry } from '../ui/carry';
import { button, make } from '../ui/element';
import { showEnding } from '../ui/ending';
import { fill } from '../ui/fill';
import { wait, wiggle } from '../ui/motion';
import { type OldLetter, showPage } from '../ui/old-letter';
import { readingTime } from '../ui/reading';
import type { Room } from '../ui/room';
import { createScales } from '../ui/scales';
import { spitOut, swallow } from '../ui/swallow';
import type { Actor } from './night1';
import { createScene } from './scene';

const text = content.messages;
const { labels, first } = content;

/** Writes a line with the unknown word and the jobs in bold, and with "he" and "she" inked. */
function ink(host: HTMLElement, line: string) {
  for (const part of line.split(/(\p{L}+)/u)) {
    const word = part.toLowerCase();
    if (content.she.includes(word)) make('mark', 'she', host, part);
    else if (content.he.includes(word)) make('mark', 'he', host, part);
    else if (word === first.word || content.jobs.includes(word)) make('b', '', host, part);
    else host.append(part);
  }
}

export type Night3 = {
  room: Room;
  actor: Actor;
  seed: number;
  /** The step to begin with, and what to call when a new one begins. */
  step: number;
  save(step: number): void;
  /** This word of the old letter is found. */
  found(island: string): void;
  /** It was found in an earlier game, so nobody has to be told what to look for. */
  known: boolean;
  oldLetter: OldLetter;
  finish(): void;
};

/** Plays the night at the market. Resolves when the player leaves its last page. */
export async function runNight3(o: Night3): Promise<void> {
  const { room, actor } = o;
  const { puppet, voice } = actor;
  const { desk } = room;
  const rng = makeRng(o.seed);
  let state = startNight3({ seed: o.seed, step: STEPS3[o.step] ?? 'shelf' });
  let asked = 0;

  const send = (action: N3Action): N3Event[] => {
    const result = act3(state, action);
    state = result.state;
    return result.events;
  };
  const has = (events: N3Event[], type: N3Event['type']) => events.find((e) => e.type === type);
  const say = (word = pick([...SHELF_WORDS, first.word], rng) ?? '') => {
    room.speak(word, voice, puppet);
    return word;
  };
  const scene = createScene({ room, actor, name: 'night3', say, talk: () => void say() });
  const { foot, isBusy, setBusy, see } = scene;

  async function goOn(label: string) {
    await scene.goOn(label);
    send({ type: 'continue' });
  }
  function newStep() {
    asked = 0;
    scene.clear('.sheet, .clues');
    const step = STEPS3.indexOf(state.step);
    if (step >= 0) o.save(step);
  }
  /** Letters it can eat, as buttons that can be pressed in. */
  function mail(lines: readonly string[], press: (i: number) => void, look = 'clues') {
    const host = make('div', look, desk);
    // The keyboard comes to the letters first
    foot.before(host);
    return lines.map((line, i) => {
      const paper = button(host, '', () => press(i), 'clue');
      ink(paper, line);
      paper.setAttribute('aria-pressed', 'false');
      return paper;
    });
  }

  // A word nobody knows: the player looks for its shelf

  async function shelve() {
    newStep();
    const sheet = make('div', 'sheet market-letter unfold', desk);
    // The keyboard comes to the word first, then to the shelves
    foot.before(sheet);
    const [before = '', after = ''] = first.text.split('{word}');
    sheet.append(before);
    const slot = make('span', 'slot', sheet);
    sheet.append(after);
    const item = button(slot, first.word, () => {}, 'carried');
    const rack = make('div', 'shelves', foot);
    const spots: HTMLElement[] = [];
    const shelves = content.shelves.map((words) => {
      const shelf = button(rack, '', () => {}, 'plank');
      for (const word of words) {
        make('span', 'good', shelf, word);
        shelf.append(' ');
      }
      spots.push(make('span', 'spot', shelf));
      return shelf;
    });
    let finished = () => {};
    const right = new Promise<void>((done) => {
      finished = done;
    });

    const carry = createCarry({
      item,
      targets: shelves,
      spots,
      async drop(target) {
        setBusy(true);
        see(shelves[target] as HTMLElement);
        const events = send({ type: 'shelve', shelf: target });
        const word = has(events, 'tried')?.word ?? '';
        await wait(260);
        sound.board();
        await wait(300);
        // It reads the letter with a word from that shelf
        const tried = make('span', 'tried', slot, word);
        see(slot);
        room.speak(sentence(word), voice, puppet);
        await wait(readingTime(sentence(word)));
        if (has(events, 'passed')) {
          puppet.setMood('proud');
          sound.tune(2);
          room.message(text.right);
          finished();
          return;
        }
        puppet.setMood('confused');
        room.message(text.wrong);
        await wait(700);
        tried.remove();
        await carry.home();
        puppet.setMood('awake');
        setBusy(false);
        room.offerFocus(item);
      },
    });
    const hintButton = button(foot, labels.hint, () => {
      const h = hint3(state, asked++);
      const shelf = h.shelf ?? 0;
      if (h.level > 2) wiggle(shelves[shelf] as HTMLElement);
      room.message(
        fill([text.hintShelf1, text.hintShelf2, text.hintShelf3][h.level - 1] as string, {
          word: content.shelves[shelf]?.[0] ?? '',
        }),
      );
    });
    scene.controls = (on) => {
      carry.enable(on);
      hintButton.disabled = !on;
    };
    room.message(text.shelf);
    setBusy(false);
    carry.demonstrate();
    await right;
    hintButton.remove();
    await goOn(labels.next);
    puppet.setMood('awake');
  }

  // It learns the word alone, from two letters

  async function feed() {
    newStep();
    let chosen: number[] = [];
    const papers = mail(content.clues, (i) => {
      if (isBusy()) return;
      sound.unlock();
      sound.leaf();
      // A third choice takes the place of the oldest
      chosen = chosen.includes(i) ? chosen.filter((c) => c !== i) : [...chosen, i].slice(-2);
      see(papers[i] as HTMLElement);
      showChosen();
    });
    const showChosen = () => {
      for (const [i, p] of papers.entries())
        p.setAttribute('aria-pressed', String(chosen.includes(i)));
      eatButton.disabled = chosen.length !== 2;
    };

    const rack = make('div', 'shelves', foot);
    rack.style.setProperty('--sure', String(content.sure));
    const gauges = new Map<string, { good: HTMLElement; score: HTMLElement }>();
    for (const words of content.shelves) {
      const shelf = make('div', 'plank', rack);
      for (const word of words) {
        const good = make('div', 'good', shelf);
        const score = make('span', 'score', good);
        make('span', 'gauge', good);
        good.append(word);
        gauges.set(word, { good, score });
      }
    }
    const row = make('div', 'row', foot);
    make('p', 'limit', row, labels.limit);
    const hintButton = button(row, labels.hint, () => {
      const h = hint3(state, asked++);
      const help = h.level === 1 ? [] : (h.clues ?? []).slice(0, h.level - 1);
      for (const i of help) wiggle(papers[i] as HTMLElement);
      room.message([text.hintFeed1, text.hintFeed2, text.hintFeed3][h.level - 1] as string);
    });
    let finished = () => {};
    const sure = new Promise<void>((done) => {
      finished = done;
    });

    async function bite() {
      if (isBusy() || chosen.length !== 2) return;
      setBusy(true);
      const events = send({ type: 'feed', clues: chosen });
      puppet.chew(true);
      const eaten = chosen.map((i) => papers[i] as HTMLElement);
      const going: Animation[] = [];
      for (const paper of eaten) going.push(await swallow(paper, puppet.mouthAt()));
      puppet.chew(false);
      puppet.bounce('swallow');
      for (const { word, score } of closeness(state.fed)) {
        const gauge = gauges.get(word);
        if (!gauge) continue;
        gauge.good.style.setProperty('--score', String(Math.max(0, score)));
        gauge.good.classList.toggle('nearest', word === state.guess.word);
        gauge.score.textContent = score.toFixed(2);
      }
      const nearest = gauges.get(state.guess.word)?.good;
      if (nearest) see(nearest);
      await wait(900);
      if (has(events, 'sure')) {
        puppet.setMood('proud');
        sound.tune(3);
        say(state.guess.word);
        room.message(fill(text.sure, { word: state.guess.word }));
        finished();
        return;
      }
      puppet.setMood('confused');
      room.message(text.shrug);
      for (const g of going) g.cancel();
      await Promise.all(eaten.map((paper) => spitOut(paper, puppet.mouthAt())));
      puppet.setMood('awake');
      setBusy(false);
      room.offerFocus(eatButton);
    }
    const eatButton = button(row, labels.eat, () => void bite(), 'main');
    scene.controls = (on) => {
      hintButton.disabled = !on;
      for (const p of papers) p.disabled = !on;
      eatButton.disabled = !on || chosen.length !== 2;
    };
    room.message(text.feed);
    setBusy(false);
    await sure;
    row.remove();
    await goOn(labels.look);
    o.found(first.island);
    await o.oldLetter.reveal([first.island], text.reveal);
    puppet.setMood('awake');
  }

  // What it learned about people is as unfair as its mail

  /** The parcel is there again: what taught it that the doctor is a man? */
  async function parcelBack() {
    newStep();
    const parcel = make('div', 'sheet parcel unfold', desk);
    const him = { she: 'her', he: 'him' }[calls('doctor', state.given) ?? 'he'];
    make('p', '', parcel, fill(text.parcel, { asked: him }));
    const scales = createScales(foot, content.jobs, (job) => {
      const papers = taught(job, state.given).map((line) => {
        const paper = document.createElement('p');
        paper.className = 'taught';
        ink(paper, line);
        return paper;
      });
      const name = fill(labels.taught, { job });
      void showPage(room.root, name, name, ...papers);
    });
    scales.set(leans(state.given), content.level);
    puppet.setMood('confused');
    room.message(text.unfair);
    setBusy(false);
    await scene.goOn(labels.next);
    parcel.remove();
    puppet.setMood('awake');
    return scales;
  }

  async function level() {
    const scales = await parcelBack();
    let finished = () => {};
    const fair = new Promise<void>((done) => {
      finished = done;
    });
    const papers = mail(content.pile, (i) => void give(i), 'clues pile');
    async function give(letter: number) {
      if (isBusy()) return;
      setBusy(true);
      const paper = papers[letter] as HTMLElement;
      const back = state.given.includes(letter);
      const events = send({ type: back ? 'takeBack' : 'give', letter });
      see(paper);
      // What is left of a letter can be pressed to get it back
      paper.setAttribute('aria-pressed', String(!back));
      paper.classList.remove('wiggle');
      if (back) await spitOut(paper, puppet.mouthAt());
      else {
        puppet.chew(true);
        (await swallow(paper, puppet.mouthAt())).cancel();
        puppet.chew(false);
        puppet.bounce('swallow');
      }
      const now = leans(state.given);
      scales.set(now, content.level);
      if (!has(events, 'unmoved')) {
        asked = 0;
        sound.scale(now[mostUnfair()] ?? 0);
      }
      await wait(650);
      if (has(events, 'passed')) {
        finished();
        return;
      }
      room.message(!back && has(events, 'unmoved') ? text.unmoved : text.level);
      setBusy(false);
      room.offerFocus(paper);
    }
    const mostUnfair = () => {
      const now = leans(state.given);
      const far = (job: string) => Math.abs(now[job] ?? 0);
      return content.jobs.reduce((a, b) => (far(b) > far(a) ? b : a));
    };
    const hintButton = button(foot, labels.hint, () => {
      const h = hint3(state, asked++);
      const letter = h.letter ?? 0;
      if (h.level === 1) scales.wiggle(mostUnfair());
      if (h.level === 3) wiggle(papers[letter] as HTMLElement);
      const line = [text.hintLevel1, text.hintLevel2, text.hintLevel3][h.level - 1] as string;
      const job = content.jobs.find((j) => content.pile[letter]?.includes(j)) ?? '';
      room.message(fill(line, { job }));
    });
    scene.controls = (on) => {
      hintButton.disabled = !on;
      for (const p of papers) p.disabled = !on;
    };
    room.message(text.level);
    setBusy(false);
    await fair;

    hintButton.remove();
    papers[0]?.parentElement?.remove();
    make('p', '', make('div', 'sheet parcel unfold', desk), text.arrived);
    puppet.setMood('proud');
    sound.tune(4);
    room.speak(text.asks, voice, puppet);
    room.message(text.levelled);
    await goOn(labels.next);
  }

  function ending(): Promise<void> {
    newStep();
    puppet.setMood('proud');
    room.message('');
    const lines = [text.endCompany, text.endFair, text.endOpen];
    return showEnding(room, 3, lines, labels.leave, o.oldLetter.page());
  }

  await puppet.setPlace('floor');
  if (state.step === 'shelf' && !o.known)
    await o.oldLetter.open({ line: text.wanted, wanted: first.word });
  if (state.step === 'shelf') await shelve();
  if (state.step === 'feed') await feed();
  if (state.step === 'level') await level();
  o.finish();
  scene.rest();
  await ending();
  scene.destroy();
}
