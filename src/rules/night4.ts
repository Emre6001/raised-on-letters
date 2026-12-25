import content from '../../content/night4.json' with { type: 'json' };
import { type Sorted, sort } from '../nlp/classifier';
import {
  bagOf,
  type Copy,
  examine,
  learn,
  type Mail,
  type Score,
  split,
  TRAYS,
  type Tray,
  twinsIn,
} from './mail';

export type Step4 = 'sort' | 'teach' | 'twins' | 'done';
export const STEPS4: readonly Step4[] = ['sort', 'teach', 'twins'];

export type N4State = {
  step: Step4;
  /** The trays the player and the creature chose, in the order of the six. */
  yours: Tray[];
  its: Sorted[];
  sacks: string[];
  /** How many exam emails were matched with their twin. */
  matched: number;
  tied: boolean;
  /** The score with twins, and the one without. */
  high: Score | null;
  low: Score | null;
  passed: boolean;
};

export type N4Action =
  | { type: 'put'; tray: Tray }
  | { type: 'takeBack' }
  | { type: 'teach'; sacks: string[] }
  | { type: 'exam' }
  | { type: 'match'; choice: number }
  | { type: 'tie' }
  | { type: 'continue' };

export type N4Event = {
  type:
    | 'sorted'
    /** None of its sacks had mail for this tray. */
    | 'missing'
    | 'scored'
    | 'twin'
    | 'other'
    | 'tied'
    | 'passed';
  tray?: Tray;
};
export type N4Result = { state: N4State; events: N4Event[] };
export type Hint4 = { level: 1 | 2 | 3; sacks?: string[]; choice?: number };

/** The night with these emails. They come from outside, because they are loaded only when needed. */
export function night4(mails: readonly Mail[]) {
  const byId = (id: number): Mail => {
    const mail = mails.find((m) => m.id === id);
    if (!mail) throw new Error(`No email ${id}`);
    return mail;
  };
  const six = content.six.map(byId);
  const sacks = content.sacks.map((sack) => ({
    ...sack,
    tray: sack.tray as Tray,
    mails: mails.filter((m) => m.sack === sack.id && !six.includes(m)),
  }));
  /** `284.1` is the first rewrite of email 284. */
  const copy = (name: string): Copy => {
    const [id = 0, way = 0] = name.split('.').map(Number);
    return { mail: byId(id), way: way as Copy['way'] };
  };
  const pairs = content.pairs.map((pair) => ({
    exam: copy(pair.exam),
    choices: pair.choices.map(copy),
  }));

  const sorted = (names: readonly string[]): Sorted[] => {
    const eaten = sacks.filter((sack) => names.includes(sack.id)).flatMap((sack) => sack.mails);
    const model = learn(eaten.map((mail) => ({ mail, way: 0 })));
    return six.map((mail) => sort(model, bagOf(mail)));
  };
  const right = (trays: readonly (string | null)[]) =>
    trays.filter((tray, i) => tray === six[i]?.tray).length;

  const start = (step: Step4): N4State => ({
    step,
    yours: [],
    its: [],
    sacks: [],
    matched: 0,
    tied: false,
    high: null,
    low: null,
    passed: false,
  });

  function act(s: N4State, a: N4Action): N4Result {
    const nothing: N4Result = { state: s, events: [] };
    if (a.type === 'continue') {
      if (!s.passed) return nothing;
      const step = STEPS4[STEPS4.indexOf(s.step) + 1] ?? 'done';
      return { state: { ...start(step), yours: s.yours, high: s.high, low: s.low }, events: [] };
    }
    if (a.type === 'takeBack') {
      if (s.step !== 'sort' || !s.yours.length) return nothing;
      return { state: { ...s, yours: s.yours.slice(0, -1), passed: false }, events: [] };
    }
    if (s.passed) return nothing;

    if (a.type === 'put' && s.step === 'sort') {
      const yours = [...s.yours, a.tray];
      const passed = yours.length === six.length;
      return { state: { ...s, yours, passed }, events: passed ? [{ type: 'passed' }] : [] };
    }
    if (a.type === 'teach' && s.step === 'teach') {
      const chosen = sacks.filter((sack) => a.sacks.includes(sack.id));
      if (a.sacks.length !== 3 || chosen.length !== 3) return nothing;
      const its = sorted(a.sacks);
      const passed = right(its.map((it) => it.tray)) >= content.pass;
      const missing = TRAYS.filter((tray) => !chosen.some((sack) => sack.tray === tray));
      return {
        state: { ...s, sacks: a.sacks, its, passed },
        events: [
          { type: 'sorted' },
          ...missing.map((tray): N4Event => ({ type: 'missing', tray })),
          ...(passed ? [{ type: 'passed' } as const] : []),
        ],
      };
    }
    if (s.step !== 'twins') return nothing;
    if (a.type === 'exam' && !s.high)
      return { state: { ...s, high: examine(split(mails, false)) }, events: [{ type: 'scored' }] };
    if (a.type === 'exam' && s.tied)
      return {
        state: { ...s, low: examine(split(mails, true)), passed: true },
        events: [{ type: 'scored' }, { type: 'passed' }],
      };
    if (a.type === 'match' && s.high) {
      const pair = pairs[s.matched];
      const choice = pair?.choices[a.choice];
      if (!pair || !choice) return nothing;
      if (choice.mail !== pair.exam.mail) return { state: s, events: [{ type: 'other' }] };
      return { state: { ...s, matched: s.matched + 1 }, events: [{ type: 'twin' }] };
    }
    if (a.type === 'tie' && s.matched === pairs.length && !s.tied)
      return { state: { ...s, tied: true }, events: [{ type: 'tied' }] };
    return nothing;
  }

  /** Plainer every time it is asked. The sacks are found by trying, not stored. */
  function hint(s: N4State, asked: number): Hint4 {
    const level = Math.min(asked + 1, 3) as Hint4['level'];
    if (s.step === 'teach') {
      const ids = sacks.map((sack) => sack.id);
      const threes = ids.flatMap((a, i) =>
        ids.slice(i + 1).flatMap((b, j) => ids.slice(i + j + 2).map((c) => [a, b, c])),
      );
      return {
        level,
        sacks: threes.find((some) => act(s, { type: 'teach', sacks: some }).state.passed),
      };
    }
    const pair = s.step === 'twins' && s.high ? pairs[s.matched] : undefined;
    if (!pair) return { level };
    return { level, choice: pair.choices.findIndex((c) => c.mail === pair.exam.mail) };
  }

  /** How many emails of the first exam have a twin in practice. */
  const twins = twinsIn(split(mails, false));
  return { six, sacks, pairs, twins, start, act, hint, right };
}
