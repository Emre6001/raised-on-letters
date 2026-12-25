import { describe, expect, test } from 'vitest';
import content from '../../content/night4.json';
import { makeRng } from '../../src/nlp/rng';
import { bagOf, examine, shared, split, textOf, twinsIn } from '../../src/rules/mail';
import { type N4Action, type N4State, night4, STEPS4 } from '../../src/rules/night4';
import { mails } from '../helpers/mails';

const night = night4(mails);
const { start, act } = night;
const types = (r: ReturnType<typeof act>) => r.events.map((e) => e.type);
const run = (s: N4State, actions: N4Action[]) =>
  actions.reduce((now, action) => act(now, action).state, s);
const right = (s: N4State) => s.its.filter((it, i) => it.tray === night.six[i]?.tray).length;
const ids = night.sacks.map((sack) => sack.id);
const threes = ids.flatMap((a, i) =>
  ids.slice(i + 1).flatMap((b, j) => ids.slice(i + j + 2).map((c) => [a, b, c])),
);
const kinds = (sacks: string[]) =>
  new Set(night.sacks.filter((sack) => sacks.includes(sack.id)).map((sack) => sack.tray));
const twinOf = (pair: number) =>
  night.pairs[pair]?.choices.findIndex((c) => c.mail.id === night.pairs[pair]?.exam.mail.id) ?? -1;

describe('the six emails and the sacks', () => {
  test('the six arrive in a mixed order', () => {
    const trays = night.six.map((m) => m.tray);
    for (const tray of ['deliver', 'junk', 'danger'])
      expect(trays.filter((t) => t === tray)).toHaveLength(2);
    trays.slice(1).forEach((tray, i) => {
      expect(tray).not.toBe(trays[i]);
    });
  });

  test('the six are never in a sack, all other emails are', () => {
    const inSacks = night.sacks.flatMap((sack) => sack.mails);
    expect(inSacks.filter((m) => night.six.includes(m))).toEqual([]);
    expect(inSacks).toHaveLength(mails.length - 6);
    for (const sack of night.sacks)
      expect(sack.mails.filter((m) => m.tray !== sack.tray)).toEqual([]);
  });

  test('three sacks sort the six only when all three kinds are among them', () => {
    expect(threes).toHaveLength(10);
    for (const sacks of threes) {
      const { state } = act(start('teach'), { type: 'teach', sacks });
      const all = kinds(sacks).size === 3;
      expect(right(state) >= content.pass, `${sacks} ${right(state)}`).toBe(all);
      if (!all) expect(right(state)).toBeLessThanOrEqual(4);
      expect(state.passed).toBe(all);
    }
  });

  test('it cannot choose a tray it has never seen, and says so', () => {
    const { state, events } = act(start('teach'), {
      type: 'teach',
      sacks: ['accounts', 'work', 'orders'],
    });
    expect(events).toEqual([{ type: 'sorted' }, { type: 'missing', tray: 'junk' }]);
    expect(state.its.map((it) => it.tray)).not.toContain('junk');
  });

  test('the reasons are words of the email', () => {
    const s = run(start('teach'), [{ type: 'teach', sacks: ['accounts', 'adverts', 'orders'] }]);
    s.its.forEach((it, i) => {
      const six = night.six[i];
      expect(it.reasons.length).toBeGreaterThan(5);
      for (const { word } of it.reasons) expect(six && bagOf(six).has(word), word).toBe(true);
    });
  });
});

describe('the exam', () => {
  test('the bag leaves out what the cleaning put in', () => {
    const text = 'Click [link], write to [address] or call [number].';
    expect([...bagOf({ subject: 'A link', text })]).toEqual([
      'a',
      'link',
      'click',
      'write',
      'to',
      'or',
      'call',
    ]);
  });

  test('the score with twins is almost perfect and far too good', () => {
    const [high, low] = [examine(split(mails, false)), examine(split(mails, true))];
    expect(high.of).toBe(60);
    expect(low.of).toBe(60);
    expect(high.right).toBeGreaterThanOrEqual(54);
    expect(high.right - low.right).toBeGreaterThanOrEqual(6);
    expect(high.marks.filter(Boolean)).toHaveLength(high.right);
  });

  test('the chosen shuffle is a typical one', () => {
    for (const tied of [false, true]) {
      const scores = Array.from({ length: 100 }, (_, s) => examine(split(mails, tied, s)).right);
      const average = scores.reduce((a, b) => a + b) / scores.length;
      const shown = examine(split(mails, tied)).right;
      expect(Math.abs(shown - average), `${shown}, ${average}`).toBeLessThanOrEqual(2);
    }
  }, 20_000);

  test('without twins no email is on both sides, with twins most are', () => {
    expect(twinsIn(split(mails, true))).not.toContain(true);
    expect(twinsIn(split(mails, false)).filter(Boolean).length).toBeGreaterThanOrEqual(48);
    expect(twinsIn(split(mails, false))).toHaveLength(60);
    for (const tied of [false, true]) {
      const { practice, exam } = split(mails, tied);
      const names = [...practice, ...exam].map((c) => `${c.mail.id}.${c.way}`);
      expect(new Set(names).size).toBe(mails.length * 3);
    }
  });

  test('every pair is one exam email and four practice emails, one of them its twin', () => {
    const { practice, exam } = split(mails, false);
    const has = (list: typeof exam, c: (typeof exam)[number]) =>
      list.some((other) => other.mail === c.mail && other.way === c.way);
    expect(night.pairs).toHaveLength(2);
    for (const pair of night.pairs) {
      expect(has(exam, pair.exam)).toBe(true);
      expect(pair.choices).toHaveLength(4);
      expect(pair.choices.filter((c) => !has(practice, c))).toEqual([]);
      expect(pair.choices.filter((c) => c.mail === pair.exam.mail)).toHaveLength(1);
      expect(new Set(pair.choices.map((c) => c.mail.id)).size).toBe(4);
      expect(pair.choices.map((c) => textOf(c).subject)).not.toContain(textOf(pair.exam).subject);
    }
  });
});

test('the words that twins share are in both texts and rare in all others', () => {
  const texts = mails.flatMap((m) => [m, ...m.again]).map(bagOf);
  for (const { exam, choices } of night.pairs) {
    const twin = choices.find((c) => c.mail === exam.mail);
    if (!twin) throw new Error('No twin');
    const words = shared(exam, twin, mails);
    expect(words.length).toBeGreaterThan(2);
    for (const word of words) {
      expect(bagOf(textOf(exam)).has(word)).toBe(true);
      expect(bagOf(textOf(twin)).has(word)).toBe(true);
      expect(texts.filter((t) => t.has(word)).length, word).toBeLessThan(texts.length / 5);
    }
  }
});

describe('the steps', () => {
  const six = Array.from({ length: 6 }, (): N4Action => ({ type: 'put', tray: 'junk' }));

  test('the last email can be taken back, also after the sixth', () => {
    const s = run(start('sort'), six);
    expect(s.passed).toBe(true);
    const back = act(s, { type: 'takeBack' }).state;
    expect(back.yours).toHaveLength(5);
    expect(back.passed).toBe(false);
    expect(act(start('sort'), { type: 'takeBack' }).state.yours).toEqual([]);
  });

  test('what the player chose is still known when it learns', () => {
    const s = run(start('sort'), [...six, { type: 'continue' }]);
    expect(s.step).toBe('teach');
    expect(s.yours).toHaveLength(6);
  });

  test('nothing can be skipped', () => {
    const same = (s: N4State, action: N4Action) =>
      expect(act(s, action)).toEqual({ state: s, events: [] });
    for (const step of STEPS4) same(start(step), { type: 'continue' });
    same(run(start('sort'), six), { type: 'put', tray: 'junk' });
    for (const sacks of [
      ['accounts', 'adverts'],
      ['accounts', 'adverts', 'adverts'],
      ['accounts', 'adverts', 'nonsense'],
      ['accounts', 'adverts', 'orders', 'logins'],
    ])
      same(start('teach'), { type: 'teach', sacks });
    const twins = start('twins');
    same(twins, { type: 'match', choice: twinOf(0) });
    same(twins, { type: 'tie' });
    const once = act(twins, { type: 'exam' });
    expect(types(once)).toEqual(['scored']);
    same(once.state, { type: 'exam' });
    same(once.state, { type: 'tie' });
    const one = act(once.state, { type: 'match', choice: twinOf(0) });
    expect(types(one)).toEqual(['twin']);
    same(one.state, { type: 'tie' });
    same(one.state, { type: 'exam' });
    const both = act(one.state, { type: 'match', choice: twinOf(1) }).state;
    same(both, { type: 'match', choice: 0 });
    same(both, { type: 'exam' });
    const tied = act(both, { type: 'tie' });
    expect(types(tied)).toEqual(['tied']);
    same(tied.state, { type: 'tie' });
    const last = act(tied.state, { type: 'exam' });
    expect(types(last)).toEqual(['scored', 'passed']);
    same(last.state, { type: 'exam' });
    expect(act(last.state, { type: 'continue' }).state.step).toBe('done');
  });

  test('a wrong choice is not a twin and changes nothing', () => {
    const s = act(start('twins'), { type: 'exam' }).state;
    for (const choice of [0, 1, 2, 3].filter((c) => c !== twinOf(0)))
      expect(act(s, { type: 'match', choice })).toEqual({ state: s, events: [{ type: 'other' }] });
    expect(act(s, { type: 'match', choice: 4 })).toEqual({ state: s, events: [] });
  });
});

const doHint = (s: N4State): N4Action => {
  if (s.passed) return { type: 'continue' };
  const hint = night.hint(s, 2);
  if (s.step === 'sort') return { type: 'put', tray: 'deliver' };
  if (s.step === 'teach') return { type: 'teach', sacks: hint.sacks ?? [] };
  if (hint.choice !== undefined) return { type: 'match', choice: hint.choice };
  return s.high && !s.tied ? { type: 'tie' } : { type: 'exam' };
};

test('the hints alone solve every step', () => {
  let s = start('sort');
  let steps = 0;
  while (s.step !== 'done' && steps++ < 20) s = act(s, doHint(s)).state;
  expect(s.step).toBe('done');
});

test('300 random actions never throw and never leave the night without a way on', () => {
  for (let seed = 0; seed < 20; seed++) {
    const next = makeRng(seed);
    const any = <T>(list: readonly T[]) => list[Math.floor(next() * list.length)] as T;
    let s = start(any(STEPS4));
    for (let i = 0; i < 300 && s.step !== 'done'; i++) {
      const action = any<N4Action>([
        { type: 'put', tray: any(['deliver', 'junk', 'danger'] as const) },
        { type: 'takeBack' },
        { type: 'teach', sacks: any(threes) },
        { type: 'teach', sacks: [] },
        { type: 'exam' },
        { type: 'match', choice: Math.floor(next() * 6) - 1 },
        { type: 'tie' },
        { type: 'continue' },
      ]);
      s = act(s, action).state;
    }
    let steps = 0;
    while (s.step !== 'done' && steps++ < 20) s = act(s, doHint(s)).state;
    expect(s.step, `seed ${seed}`).toBe('done');
  }
});
