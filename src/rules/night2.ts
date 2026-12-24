import content from '../../content/night2.json';
import { guess, type Model, options, train, words, writeLine } from '../nlp/ngram';
import { makeRng } from '../nlp/rng';
import type { Dials } from './quirks';

export type Step2 = 'ropes' | 'eaten' | 'fresh' | 'storm' | 'done';
export const STEPS: readonly Step2[] = ['ropes', 'eaten', 'fresh', 'storm'];

export type Card = { text: string; broken: number };
export type N2State = {
  step: Step2;
  dials: Dials;
  /** What the player wrote about it. It joins what it writes, never what it repairs. */
  about: string;
  seed: number;
  /** How many words it looks back at. */
  memory: number;
  /** How much of a chance rare words get. */
  daring: number;
  /** A word for every hole, or nothing yet. */
  filled: string[];
  /** Right answers, once it has tried this letter. */
  score: number | null;
  cards: Card[];
  tries: number;
  passed: boolean;
};

export type N2Action =
  | { type: 'rope'; hole: number; word: string }
  | { type: 'memory' | 'daring'; value: number }
  | { type: 'read' | 'write' | 'continue' };

export type N2Event = {
  type:
    | 'roped'
    | 'ropeSlipped'
    | 'filled'
    /** It has read these words, but several others followed equally often. */
    | 'undecided'
    /** It has never read these words in this order. */
    | 'deadStop'
    | 'scored'
    | 'wrote'
    | 'tooAlike'
    | 'snapped'
    | 'passed';
  hole?: number;
  /** How often that pair was read, or how many were right or broken. */
  count?: number;
};

export type N2Result = { state: N2State; events: N2Event[] };
export type Hole = { answer: string; before: string[]; at: number };

const LETTERS = { ropes: content.ropes, eaten: content.eaten, fresh: content.fresh };
const harbour = train(content.diet);
let own: { about: string; model: Model } | null = null;
/** The harbour letters and what the player wrote. */
const ownModel = (about: string) => {
  if (own?.about !== about) own = { about, model: train([...content.diet, about]) };
  return own.model;
};

/** The letter of a step as words, and where its holes are. */
function read(text: string): Hole[] {
  const all = words(text);
  const answers = [...text.matchAll(/\[(.+?)\]/g)].map((m) => m[1] as string);
  let from = 0;
  const marked: string[] = text.match(/\[?[\p{L}'’]+\]?|[.!?]+/gu) ?? [];
  return answers.map((answer) => {
    const at = marked.indexOf(`[${answer}]`, from);
    from = at + 1;
    return { answer: answer.toLowerCase(), before: all.slice(0, at), at };
  });
}

export const letterText = (step: Step2): string =>
  step in LETTERS ? LETTERS[step as 'ropes'] : '';
export const holesOf = ({ step }: Pick<N2State, 'step'>): Hole[] => read(letterText(step));

/** How often these two words stood together in the harbour letters. */
export const seen = (first: string, second: string): number =>
  options(harbour, [first.toLowerCase()], 1).find((o) => o.word === second)?.count ?? 0;

/** The words in front of a hole, with what it wrote itself in the holes before. */
export function wordsBefore(s: Pick<N2State, 'step' | 'filled'>, hole: number): string[] {
  const holes = holesOf(s);
  const before = [...(holes[hole]?.before ?? [])];
  holes.slice(0, hole).forEach(({ at }, i) => {
    before[at] = s.filled[i] ?? '';
  });
  return before;
}

const clamp = (value: number, [low, high]: readonly [number, number]) =>
  Math.min(high, Math.max(low, value));

const enter = (s: N2State, step: Step2): N2State => ({
  ...s,
  step,
  filled: holesOf({ step }).map(() => ''),
  score: null,
  cards: [],
  tries: 0,
  passed: false,
});

export function startNight2(o: {
  dials: Dials;
  about: string;
  seed: number;
  step?: Step2;
}): N2State {
  const { dials, about, seed, step = 'ropes' } = o;
  const s: N2State = {
    step,
    dials,
    about,
    seed,
    // The storm can only be reached with the memory that finished the new letter
    memory: step === 'storm' ? best(dials) : dials.memory[0],
    daring: dials.daringStart,
    filled: [],
    score: null,
    cards: [],
    tries: 0,
    passed: false,
  };
  return enter(s, step);
}

function repair(s: Pick<N2State, 'step' | 'memory'>): {
  filled: string[];
  score: number;
  events: N2Event[];
} {
  const events: N2Event[] = [];
  const holes = holesOf(s);
  let now = { ...s, filled: holes.map(() => '') };
  holes.forEach((_, hole) => {
    const before = wordsBefore(now, hole);
    const word = guess(harbour, before, s.memory);
    if (word) {
      now = { ...now, filled: now.filled.with(hole, word) };
      events.push({ type: 'filled', hole });
    } else
      events.push({
        type: options(harbour, before, s.memory).length ? 'undecided' : 'deadStop',
        hole,
      });
  });
  const score = holes.filter(({ answer }, i) => now.filled[i] === answer).length;
  return { filled: now.filled, score, events };
}

/** The memory that repairs the new letter best. */
function best(d: Dials): number {
  let [memory, top] = [d.memory[0], -1];
  for (let m = d.memory[0]; m <= d.memory[1]; m++) {
    const { score } = repair({ step: 'fresh', memory: m });
    if (score > top) [memory, top] = [m, score];
  }
  return memory;
}

export function alike(a: string, b: string): number {
  const [x, y] = [new Set(words(a)), new Set(words(b))];
  const all = new Set([...x, ...y]).size;
  return all ? [...x].filter((w) => y.has(w)).length / all : 1;
}

/** Which words of a line never stood behind the word before them. */
export function brokenPairs(about: string, text: string): number[] {
  const model = ownModel(about);
  const line = words(text);
  return line.flatMap((word, i) =>
    !i || options(model, line.slice(0, i), 1).some((o) => o.word === word) ? [] : [i],
  );
}

function write(s: N2State): N2Result {
  const rng = makeRng(s.seed + s.tries);
  const model = ownModel(s.about);
  const { memory, daring } = s;
  const cards = Array.from({ length: content.cards }, () => {
    const { text } = writeLine(model, { memory, daring, rng });
    return { text, broken: brokenPairs(s.about, text).length };
  });
  const broken = cards.reduce((sum, c) => sum + c.broken, 0);
  const same = cards.some((a, i) =>
    cards.slice(i + 1).some((b) => alike(a.text, b.text) >= content.alike),
  );
  const events: N2Event[] = [{ type: 'wrote', count: broken }];
  if (broken > content.brokenAllowed) events.push({ type: 'snapped', count: broken });
  if (same) events.push({ type: 'tooAlike' });
  const passed = events.length === 1;
  if (passed) events.push({ type: 'passed' });
  return { state: { ...s, cards, passed, tries: s.tries + 1 }, events };
}

function rope(s: N2State, hole: number, word: string): N2Result {
  const target = holesOf(s)[hole];
  if (!target || s.filled[hole] || s.filled.includes(word) || !content.loose.includes(word))
    return { state: s, events: [] };
  const count = seen(target.before.at(-1) ?? '', word);
  if (!count)
    return {
      state: { ...s, tries: s.tries + 1 },
      events: [{ type: 'ropeSlipped', hole, count }],
    };
  const filled = s.filled.with(hole, word);
  const passed = filled.every(Boolean);
  const events: N2Event[] = [{ type: 'roped', hole, count }];
  if (passed) events.push({ type: 'passed' });
  return { state: { ...s, filled, passed, tries: 0 }, events };
}

export function act2(s: N2State, a: N2Action): N2Result {
  const same: N2Result = { state: s, events: [] };
  const repairs = s.step === 'eaten' || s.step === 'fresh';
  switch (a.type) {
    case 'rope':
      return s.step === 'ropes' ? rope(s, a.hole, a.word) : same;
    case 'memory': {
      const memory = Math.round(clamp(a.value, s.dials.memory));
      if (memory === s.memory) return same;
      const state = { ...s, memory };
      // The new letter is solved by one memory, so another one has to prove itself
      const again =
        s.step === 'fresh' ? { filled: s.filled.map(() => ''), score: null, passed: false } : {};
      return { state: { ...state, ...again }, events: [] };
    }
    case 'daring':
      return { state: { ...s, daring: clamp(a.value, s.dials.daring) }, events: [] };
    case 'read': {
      if (!repairs) return same;
      const { filled, score, events } = repair(s);
      events.push({ type: 'scored', count: score });
      // A letter it has eaten is only practice
      const passed = s.step === 'eaten' || score >= content.needed;
      if (s.step === 'fresh' && passed) events.push({ type: 'passed' });
      return { state: { ...s, filled, score, passed, tries: s.tries + 1 }, events };
    }
    case 'write':
      return s.step === 'storm' ? write(s) : same;
    case 'continue': {
      if (!s.passed) return same;
      const next = STEPS[STEPS.indexOf(s.step) + 1] ?? 'done';
      return { state: enter(s, next), events: [] };
    }
  }
}

export type Hint2 = {
  level: 1 | 2 | 3;
  hole?: number;
  word?: string;
  memory?: number;
  daring?: number;
};

/** Glance, nudge, then show. `tries` counts what did not work in this step. */
export function hint2(s: N2State, tries: number): Hint2 {
  const level = tries < 1 ? 1 : tries < 2 ? 2 : 3;
  if (s.step === 'ropes') {
    const hole = s.filled.indexOf('');
    if (hole < 0 || level < 3) return hole < 0 ? { level } : { level, hole };
    const before = holesOf(s)[hole]?.before.at(-1) ?? '';
    const free = content.loose.filter((w) => !s.filled.includes(w));
    const word = free.sort((a, b) => seen(before, b) - seen(before, a))[0];
    return word ? { level, hole, word } : { level, hole };
  }
  if (level < 3) return { level };
  if (s.step === 'storm') return { level, daring: clamp(content.goodDaring, s.dials.daring) };
  return { level, memory: best(s.dials) };
}

/** The gap that best shows what the memory dial does: every word it could look at can be read. */
export function showcase({ step }: Pick<N2State, 'step'>): number {
  const holes = holesOf({ step });
  const gaps = new Set(holes.map((h) => h.at));
  const clear = holes.findIndex(
    ({ at }) => at >= 4 && [1, 2, 3, 4].every((back) => !gaps.has(at - back)),
  );
  return Math.max(0, clear);
}

/** A few words of its own, from the harbour letters and what the player wrote. */
export const murmur = (s: N2State, rng: () => number): string =>
  writeLine(ownModel(s.about), {
    memory: Math.min(2, s.dials.memory[1]),
    daring: clamp(0.6, s.dials.daring),
    rng,
    maxWords: 5,
  }).text;
