import { expect, test } from 'vitest';
import content from '../../content/night2.json';
import {
  act2,
  alike,
  brokenPairs,
  hint2,
  holesOf,
  type N2Action,
  type N2Event,
  type N2State,
  type Step2,
  seen,
  startNight2,
  wordsBefore,
} from '../../src/rules/night2';
import { dials, QUIRKS } from '../../src/rules/quirks';

const ABOUT = 'It likes rain. It is afraid of stairs.';
const begin = (step: Step2 = 'ropes', o: Partial<Parameters<typeof startNight2>[0]> = {}) =>
  startNight2({ dials: dials('steady'), about: ABOUT, seed: 1, step, ...o });

/** Plays actions one after another. */
function play(s: N2State, ...actions: N2Action[]) {
  let state = s;
  const events: N2Event[] = [];
  for (const a of actions) {
    const r = act2(state, a);
    state = r.state;
    events.push(...r.events);
  }
  return { state, events, types: events.map((e) => e.type) };
}
const readAt = (step: Step2, value: number, about = ABOUT) =>
  play(begin(step, { about }), { type: 'memory', value }, { type: 'read' });
const writeAt = (daring: number, seed: number, about = ABOUT) =>
  play(begin('storm', { seed, about }), { type: 'daring', value: daring }, { type: 'write' });

test('eaten letter scores 1, 2, 5, 5', () => {
  expect([1, 2, 3, 4].map((m) => readAt('eaten', m).state.score)).toEqual([1, 2, 5, 5]);
});

test('fresh letter scores 0, 5, 0, 0, with 5 dead stops at memory 3 and 4', () => {
  const runs = [1, 2, 3, 4].map((m) => readAt('fresh', m));
  expect(runs.map((r) => r.state.score)).toEqual([0, 5, 0, 0]);
  const stops = runs.map((r) => r.types.filter((t) => t === 'deadStop').length);
  expect(stops.slice(1)).toEqual([0, 5, 5]);
});

test('it only looks at words that can still be read, or that it wrote itself', () => {
  const s = readAt('eaten', 1).state;
  const [first, second] = holesOf(s);
  expect(wordsBefore(begin('eaten'), 1)[first?.at ?? -1]).toBe('');
  expect(wordsBefore(s, 1)[first?.at ?? -1]).toBe(s.filled[0]);
  expect(second?.before.length).toBe(4);
});

test('fresh needs 4 of 5 to pass; the eaten score never blocks', () => {
  for (const memory of [1, 2, 3, 4]) {
    const eaten = readAt('eaten', memory).state;
    expect(play(eaten, { type: 'continue' }).state.step).toBe('fresh');
    const fresh = readAt('fresh', memory);
    const passes = (fresh.state.score ?? 0) >= 4;
    expect(fresh.types.includes('passed')).toBe(passes);
    expect(play(fresh.state, { type: 'continue' }).state.step).toBe(passes ? 'storm' : 'fresh');
  }
  // Nothing goes on before the creature has tried
  expect(play(begin('eaten'), { type: 'continue' }).state.step).toBe('eaten');
});

test('every rope hole has at least one loose word that holds', () => {
  const s = begin();
  for (const hole of holesOf(s)) {
    const holding = content.loose.filter((w) => seen(hole.before.at(-1) ?? '', w) > 0);
    expect(holding.length, hole.answer).toBeGreaterThan(0);
  }
});

test('a rope that was seen holds, another slips, and a word is used once', () => {
  const slip = play(begin(), { type: 'rope', hole: 0, word: 'bell' });
  expect(slip.events).toEqual([{ type: 'ropeSlipped', hole: 0, count: 0 }]);
  expect(slip.state.filled).toEqual(['', '', '']);

  const hold = play(begin(), { type: 'rope', hole: 1, word: 'boat' });
  expect(hold.events).toEqual([{ type: 'roped', hole: 1, count: seen('the', 'boat') }]);
  expect(seen('the', 'boat')).toBeGreaterThan(5);
  expect(play(hold.state, { type: 'rope', hole: 2, word: 'boat' }).events).toEqual([]);
  expect(play(hold.state, { type: 'rope', hole: 1, word: 'harbour' }).events).toEqual([]);
  expect(play(hold.state, { type: 'rope', hole: 9, word: 'hat' }).events).toEqual([]);
});

test('three good ropes finish the letter, in any order that holds', () => {
  const { state, types } = play(
    begin(),
    { type: 'rope', hole: 2, word: 'boat' },
    { type: 'rope', hole: 0, word: 'hat' },
    { type: 'rope', hole: 1, word: 'harbour' },
  );
  expect(types.at(-1)).toBe('passed');
  expect(play(state, { type: 'continue' }).state.step).toBe('eaten');
});

test('storm at memory 2: daring 0.5 passes over 75% of 200 seeds, 0.1 under 50%, 1.6 under 5%', () => {
  const rate = (daring: number) => {
    let passed = 0;
    for (let seed = 0; seed < 200; seed++)
      if (writeAt(daring, seed * 100).types.includes('passed')) passed++;
    return passed / 200;
  };
  expect(rate(0.5)).toBeGreaterThan(0.75);
  expect(rate(0.1)).toBeLessThan(0.5);
  expect(rate(1.6)).toBeLessThan(0.05);
});

test('a storm that fails says why', () => {
  const calm = Array.from({ length: 30 }, (_, i) => writeAt(0.1, i * 100));
  expect(calm.some((r) => r.types.includes('tooAlike'))).toBe(true);
  expect(calm.every((r) => !r.types.includes('snapped'))).toBe(true);
  const wild = writeAt(1.6, 3);
  expect(wild.types).toContain('snapped');
  expect(wild.types).not.toContain('passed');
});

test('each try writes other postcards, the same seed writes the same ones', () => {
  const once = writeAt(0.6, 5).state;
  expect(writeAt(0.6, 5).state.cards).toEqual(once.cards);
  expect(play(once, { type: 'write' }).state.cards).not.toEqual(once.cards);
});

test('the broken pairs can be pointed at, and match the count', () => {
  for (const { text, broken } of writeAt(1.6, 3).state.cards)
    expect(brokenPairs(ABOUT, text)).toHaveLength(broken);
});

test('the first word of a line has no rope that could break', () => {
  expect(brokenPairs(ABOUT, 'gone gone')).toEqual([1]);
  expect(brokenPairs(ABOUT, 'gone')).toEqual([]);
});

test('the dials stay inside what the quirk allows', () => {
  const s = begin('fresh', { dials: dials('forgetful') });
  expect(play(s, { type: 'memory', value: 4 }).state.memory).toBe(2);
  const risky = begin('storm', { dials: dials('risk') });
  expect(play(risky, { type: 'daring', value: 0.1 }).state.daring).toBe(0.6);
});

test.each(QUIRKS)('%s can pass every step within its own dials', (quirk) => {
  let passed = 0;
  for (let seed = 0; seed < 50; seed++) {
    let s = begin('ropes', { dials: dials(quirk), seed: seed * 1000 });
    for (let i = 0; i < 40 && s.step !== 'done'; i++) s = follow(s);
    if (s.step === 'done') passed++;
  }
  expect(passed).toBe(50);
});

test('player text changes storm lines but never the eaten or fresh scores', () => {
  const other = 'The captain walks in the harbour near the old pier. My uncle says the soup.';
  for (const step of ['eaten', 'fresh'] as const)
    for (const m of [1, 2, 3, 4])
      expect(readAt(step, m, other).state).toMatchObject({
        score: readAt(step, m).state.score,
        filled: readAt(step, m).state.filled,
      });
  const lines = (about: string) =>
    [1, 2, 3, 4, 5].map((seed) => writeAt(0.6, seed * 100, about).state.cards);
  expect(lines(other)).not.toEqual(lines(ABOUT));
});

/** Does what a level 3 hint says. */
function follow(s: N2State): N2State {
  const h = hint2(s, 99);
  expect(h.level).toBe(3);
  if (h.word !== undefined)
    return play(s, { type: 'rope', hole: h.hole ?? -1, word: h.word }).state;
  let next = s;
  if (h.memory !== undefined) next = play(next, { type: 'memory', value: h.memory }).state;
  if (h.daring !== undefined) next = play(next, { type: 'daring', value: h.daring }).state;
  return play(next, { type: s.step === 'storm' ? 'write' : 'read' }, { type: 'continue' }).state;
}

test.each(['ropes', 'eaten', 'fresh', 'storm'] as const)(
  'level 3 hints, followed from %s, always finish the night',
  (step) => {
    let s = begin(step);
    for (let i = 0; i < 40 && s.step !== 'done'; i++) s = follow(s);
    expect(s.step).toBe('done');
  },
);

test('level 1 and 2 hints never name the answer', () => {
  for (const step of ['ropes', 'eaten', 'fresh', 'storm'] as const)
    for (const tries of [0, 1, 2]) {
      const h = hint2(begin(step), tries);
      if (h.level === 3) continue;
      expect(h).not.toHaveProperty('word');
      expect(h).not.toHaveProperty('memory');
      expect(h).not.toHaveProperty('daring');
    }
  expect(hint2(begin(), 0).level).toBe(1);
  expect(hint2(begin(), 1).level).toBe(2);
  expect(hint2(begin(), 2).level).toBe(3);
});

test('alike: shared words divided by all different words', () => {
  expect(alike('the boat is late', 'the boat is late')).toBe(1);
  expect(alike('the boat', 'a gull')).toBe(0);
  expect(alike('the boat the boat', 'the soup')).toBeCloseTo(1 / 3);
  expect(alike('', '')).toBe(1);
});

test('a solved new letter is open again once the dial moves, and only then', () => {
  const solved = readAt('fresh', 2).state;
  expect(solved.passed).toBe(true);
  expect(play(solved, { type: 'memory', value: 2 }).state.passed).toBe(true);
  const turned = play(solved, { type: 'memory', value: 4 }).state;
  expect(turned).toMatchObject({ passed: false, score: null });
  expect(play(turned, { type: 'continue' }).state.step).toBe('fresh');
});
