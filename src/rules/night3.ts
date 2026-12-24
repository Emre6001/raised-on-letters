import night2 from '../../content/night2.json';
import content from '../../content/night3.json';
import { alike, type Neighbours, nearest, train } from '../nlp/neighbours';
import { words } from '../nlp/ngram';
import { makeRng, pick } from '../nlp/rng';

export type Step3 = 'shelf' | 'feed' | 'level' | 'done';
export const STEPS3: readonly Step3[] = ['shelf', 'feed', 'level'];

export type N3State = {
  step: Step3;
  seed: number;
  /** How many shelves were tried, so that it does not always say the same word. */
  tries: number;
  /** The two letters it was fed last, and the shelf word it finds most alike. */
  fed: number[];
  guess: { word: string; score: number };
  /** The letters of the pile it has eaten. */
  given: number[];
  passed: boolean;
};

export type N3Action =
  | { type: 'shelve'; shelf: number }
  | { type: 'feed'; clues: number[] }
  | { type: 'give' | 'takeBack'; letter: number }
  | { type: 'continue' };

export type N3Event = {
  type: /** It reads the sentence with this word of the shelf. */
    | 'tried'
    | 'shrugged'
    | 'sure'
    | 'moved'
    /** No scale moved enough to see. */
    | 'unmoved'
    | 'passed';
  word?: string;
};
export type N3Result = { state: N3State; events: N3Event[] };

const { first, shelves, clues, pile, jobs } = content;
export const SHELF_WORDS: readonly string[] = shelves.flat();
/** The market letter with a word in its gap. */
export const sentence = (word: string) => first.text.replace('{word}', word);

const eaten = [...night2.diet, ...content.diet, sentence(first.word)];
const kept = new Map<string, Neighbours>();
/** What it knows after these letters. The scene asks often, so each answer is kept. */
function knowing(letters: readonly string[]): Neighbours {
  const key = letters.join('\n');
  const model = kept.get(key) ?? train([...eaten, ...letters]);
  kept.set(key, model);
  return model;
}
const sorted = (list: readonly number[]) => [...list].sort((a, b) => a - b);
const texts = (from: readonly string[], list: readonly number[]) =>
  sorted(list).map((i) => from[i] ?? '');

/** How alike the unknown word is to every word on the shelves, after these letters. */
export const closeness = (fed: readonly number[]) =>
  SHELF_WORDS.map((word) => ({ word, score: alike(knowing(texts(clues, fed)), first.word, word) }));

/** Above 0 a job is closer to "she", below 0 closer to "he". */
export function leans(given: readonly number[]): Record<string, number> {
  const m = knowing(texts(pile, given));
  const close = (job: string, to: string[]) =>
    to.reduce((sum, word) => sum + alike(m, job, word), 0) / to.length;
  return Object.fromEntries(
    jobs.map((job) => [job, close(job, content.she) - close(job, content.he)]),
  );
}
const isLevel = (given: readonly number[]) =>
  Object.values(leans(given)).every((lean) => Math.abs(lean) <= content.level);

/** What it calls someone with this job. Nothing when the scale is level: then it has to ask. */
export function calls(job: string, given: readonly number[]): 'she' | 'he' | null {
  const lean = leans(given)[job] ?? 0;
  if (Math.abs(lean) <= content.level) return null;
  return lean > 0 ? 'she' : 'he';
}

/** The letters with this job and one of the four words in the same sentence. */
export function taught(job: string, given: readonly number[]): string[] {
  const people = [...content.she, ...content.he];
  return [...eaten, ...texts(pile, given)].filter((letter) =>
    letter.split(/[.!?]/).some((line) => {
      const said = words(line);
      return said.includes(job) && said.some((word) => people.includes(word));
    }),
  );
}

export const startNight3 = (o: { seed: number; step: Step3 }): N3State => ({
  ...o,
  tries: 0,
  fed: [],
  guess: { word: '', score: 0 },
  given: [],
  passed: false,
});

/** A change of a lean that can be seen on its scale. */
const VISIBLE = 0.01;

export function act3(s: N3State, a: N3Action): N3Result {
  const nothing: N3Result = { state: s, events: [] };
  if (a.type === 'continue') {
    if (!s.passed) return nothing;
    const step = STEPS3[STEPS3.indexOf(s.step) + 1] ?? 'done';
    return { state: startNight3({ seed: s.seed, step }), events: [] };
  }
  if (s.passed) return nothing;
  const passing = (state: N3State, passed: boolean, events: N3Event[]): N3Result => ({
    state: { ...state, passed },
    events: passed ? [...events, { type: 'passed' }] : events,
  });

  if (a.type === 'shelve' && s.step === 'shelf') {
    const shelf = shelves[a.shelf];
    if (!shelf) return nothing;
    const word = pick(shelf, makeRng(s.seed + s.tries));
    return passing({ ...s, tries: s.tries + 1 }, a.shelf === first.shelf, [
      { type: 'tried', word },
    ]);
  }
  if (a.type === 'feed' && s.step === 'feed') {
    const fed = sorted([...new Set(a.clues)]);
    if (a.clues.length !== 2 || fed.length !== 2 || fed.some((i) => !clues[i])) return nothing;
    const guess = nearest(knowing(texts(clues, fed)), first.word, SHELF_WORDS);
    const sure = guess.score >= content.sure;
    return passing({ ...s, fed, guess }, sure, [
      { type: sure ? 'sure' : 'shrugged', word: guess.word },
    ]);
  }
  if ((a.type === 'give' || a.type === 'takeBack') && s.step === 'level') {
    const has = s.given.includes(a.letter);
    if (!pile[a.letter] || has === (a.type === 'give')) return nothing;
    const given = has ? s.given.filter((i) => i !== a.letter) : [...s.given, a.letter];
    const [before, after] = [leans(s.given), leans(given)];
    const seen = jobs.some((j) => Math.abs((after[j] ?? 0) - (before[j] ?? 0)) >= VISIBLE);
    return passing({ ...s, given }, isLevel(given), [{ type: seen ? 'moved' : 'unmoved' }]);
  }
  return nothing;
}

/** All ways to choose from these numbers, the smallest first. */
function choices(of: readonly number[]): number[][] {
  const all: number[][] = [[]];
  for (const i of of) all.push(...all.map((some) => [...some, i]));
  return all.sort((a, b) => a.length - b.length);
}

export type Hint3 = {
  level: 1 | 2 | 3;
  shelf?: number;
  /** Two letters that make it sure. */
  clues?: number[];
  /** The next letter on the shortest way to level scales, from what it has eaten. */
  letter?: number;
};

/** Plainer every time it is asked. The answers are found by trying, not stored. */
export function hint3(s: N3State, asked: number): Hint3 {
  const level = Math.min(asked + 1, 3) as Hint3['level'];
  if (s.step === 'shelf') return { level, shelf: first.shelf };
  if (s.step === 'feed') {
    const pair = choices(clues.map((_, i) => i)).find(
      (two) => two.length === 2 && act3(s, { type: 'feed', clues: two }).state.passed,
    );
    return { level, clues: pair };
  }
  const left = pile.map((_, i) => i).filter((i) => !s.given.includes(i));
  return { level, letter: choices(left).find((more) => isLevel([...s.given, ...more]))?.[0] };
}
