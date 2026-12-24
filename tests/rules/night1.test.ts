import { describe, expect, test } from 'vitest';
import { cost } from '../../src/nlp/pieces';
import {
  act,
  goalOf,
  hint,
  isOut,
  LETTERS,
  type N1Action,
  type N1Event,
  type N1State,
  resume,
  savings,
  start,
} from '../../src/rules/night1';

const GOOD = ['ing', 'boat', 'house', 'keep'];
const TRAP = ['ing', 'boatkeeper', 'housekeeper', 'houseboat'];

const waxLimit = LETTERS.find((l) => l.id === 'wax')?.limit as number;

const letter = (s: N1State) => LETTERS[s.index];
const bites = (s: N1State) => cost(letter(s)?.text ?? '', s.pieces);
const types = (events: N1Event[]) => events.map((e) => e.type);

function run(state: N1State, ...actions: N1Action[]) {
  const events: N1Event[] = [];
  for (const action of actions) {
    const next = act(state, action);
    state = next.state;
    events.push(...next.events);
  }
  return { state, events };
}

const tear = (text: string): N1Action => ({ type: 'tear', text });
const drop = (piece: string): N1Action => ({ type: 'drop', piece });
const OPEN: N1Action = { type: 'open' };
const EAT: N1Action = { type: 'eat' };

/** Swaps until it knows exactly these pieces. */
const teach = (s: N1State, pieces: string[]) =>
  run(
    s,
    ...s.pieces.filter((p) => !pieces.includes(p)).map(drop),
    ...pieces.filter((p) => !s.pieces.includes(p)).map(tear),
  ).state;

function reach(id: string, pieces: string[] = GOOD): N1State {
  let s = run(start(), tear('light')).state;
  const plan: Record<string, string[]> = {
    king: ['ing'],
    boat: pieces,
  };
  for (let tries = 0; letter(s)?.id !== id; tries++) {
    if (tries > 9) throw new Error(`Cannot reach ${id}`);
    s = run(s, OPEN).state;
    const want = plan[letter(s)?.id ?? ''];
    if (want) s = teach(s, want);
    s = run(s, EAT).state;
  }
  return run(s, OPEN).state;
}

test('the scrap: any tear moves on, and nothing is remembered from it', () => {
  const { state, events } = run(start(), tear('house'));
  expect(types(events)).toEqual(['tore', 'nextLetter']);
  expect(state).toMatchObject({ index: 1, pieces: [], phase: 'mail' });
});

describe('king', () => {
  test('"ing" saves 12 and passes', () => {
    const s = teach(reach('king'), ['ing']);
    expect(savings(s, 'ing')).toBe(12);
    const { state, events } = run(s, EAT);
    expect(types(events)).toEqual(['ate', 'nextLetter']);
    expect(letter(state)?.id).toBe('boat');
    expect(state.pieces).toEqual(['ing']);
  });

  test('"king" saves 3 and fails: dawn comes and it falls asleep on the same letter', () => {
    const s = reach('king');
    expect(savings(s, 'king')).toBe(3);
    const { state, events } = run(s, tear('king'), EAT);
    expect(types(events)).toEqual(['tore', 'dawn', 'fellAsleep']);
    expect(state).toMatchObject({ index: s.index, asleep: true, phase: 'reading' });
  });

  test('it wakes only when the letter would finish before dawn', () => {
    const asleep = run(reach('king'), tear('king'), EAT).state;
    const spat = run(asleep, drop('king'));
    expect(spat.state.asleep).toBe(true);
    const woken = run(spat.state, tear('ing'));
    expect(types(woken.events)).toEqual(['tore', 'wokeUp']);
    expect(woken.state.asleep).toBe(false);
  });
});

test('boat: small parts are quicker, but long words pass too', () => {
  const good = teach(reach('boat'), GOOD);
  const trap = teach(reach('boat'), TRAP);
  expect([bites(good), bites(trap)]).toEqual([28, 34]);
  for (const s of [good, trap]) {
    expect(types(run(s, EAT).events)).toContain('climbedOut');
    expect(letter(run(s, EAT).state)?.id).toBe('wax');
  }
});

test('boat: what it learned from the king letter stays, with room for three more', () => {
  const s = run(reach('boat'), tear('boat'), tear('house'), tear('keep')).state;
  expect(s.pieces).toEqual(GOOD);
  expect(run(s, tear('the')).events).toEqual([{ type: 'refused', reason: 'full' }]);
});

test('the wax letter has no longer word that was in the practice letter', () => {
  const words = (id: string) =>
    (
      LETTERS.find((l) => l.id === id)
        ?.text.toLowerCase()
        .match(/[a-z]+/g) ?? []
    ).filter((w) => w.length > 3);
  expect(words('wax').filter((w) => words('boat').includes(w))).toEqual([]);
});

test('wax: the good set passes', () => {
  const s = reach('wax');
  expect(bites(s)).toBe(44);
  expect(letter(run(s, EAT).state)?.id).toBe('island');
});

test('wax: the trap fails and sends it back to the practice letter, asleep', () => {
  const s = reach('wax', TRAP);
  expect(bites(s)).toBe(67);
  const { state, events } = run(s, EAT);
  expect(types(events)).toEqual(['dawn', 'fellAsleep', 'nextLetter']);
  expect(letter(state)?.id).toBe('boat');
  expect(state).toMatchObject({ asleep: true, phase: 'reading', pieces: TRAP });
});

describe('after the wax letter fails', () => {
  const back = () => run(reach('wax', TRAP), EAT).state;

  test('the numbers count for the wax letter, so the next try is not a guess', () => {
    const s = back();
    expect(goalOf(s).id).toBe('wax');
    expect(savings(s, 'boatkeeper')).toBe(0);
    expect(savings(s, 'keep')).toBeGreaterThan(0);
    expect(goalOf(reach('boat')).id).toBe('boat');
  });

  test('it wakes only when its pieces are good enough for the wax letter', () => {
    const spat = run(back(), drop('boatkeeper'));
    expect(spat.state.asleep).toBe(true);
    const woken = run(spat.state, tear('keep'), drop('houseboat'), tear('boat'));
    expect(types(woken.events)).toContain('wokeUp');
    expect(woken.state.asleep).toBe(false);
  });

  test('it goes straight back to the wax letter, without eating the practice letter again', () => {
    const awake = teach(back(), GOOD);
    const { state, events } = run(awake, EAT);
    expect(types(events)).toEqual(['nextLetter']);
    expect(letter(state)?.id).toBe('wax');
    expect(letter(run(state, OPEN, EAT).state)?.id).toBe('island');
  });
});

test('good enough is good enough: the wax letter does not ask for the best pieces', () => {
  const passes = (pieces: string[]) => types(run(reach('wax', pieces), EAT).events).includes('ate');
  expect(passes(['ing', 'the', 'boat', 'house'])).toBe(true);
  expect(passes(['the', 'boat', 'house', 'keep'])).toBe(true);
  expect(passes(['ing', 'keep', 'housekeeper', 'boat'])).toBe(true);
  expect(passes(['the', 'boatkeeper', 'housekeeper', 'houseboat'])).toBe(false);
});

test('locked letters refuse tearing and swapping, each with its own reason', () => {
  const wax = reach('wax');
  expect(run(wax, tear('looking')).events).toEqual([{ type: 'refused', reason: 'wax' }]);
  expect(run(wax, drop('boat')).events).toEqual([{ type: 'refused', reason: 'wax' }]);
  const island = reach('island');
  expect(run(island, tear('old')).events).toEqual([{ type: 'refused', reason: 'language' }]);
});

test('the island letter always chokes it, and the night ends', () => {
  const { state, events } = run(reach('island'), EAT);
  expect(types(events)).toEqual(['choked', 'finished']);
  expect(state.phase).toBe('done');
});

test('refusals each have their own reason and change nothing', () => {
  const s = teach(reach('boat'), GOOD);
  const reason = (state: N1State, action: N1Action) => {
    const next = run(state, action);
    expect(next.state).toEqual(state);
    const [first] = next.events;
    return first?.type === 'refused' ? first.reason : null;
  };
  expect(reason(s, tear('keeps'))).toBe('full');
  expect(reason(s, tear('boat'))).toBe('known');
  expect(reason(s, tear('t'))).toBe('short');
  expect(reason(s, tear('zebra'))).toBe('absent');
  expect(reason(run(start(), tear('light')).state, tear('ing'))).toBe('closed');
});

test('tearing counts the copies that come loose', () => {
  expect(run(reach('king'), tear('ing')).events).toContainEqual(
    expect.objectContaining({ type: 'tore', count: 6 }),
  );
});

test('eating twice in a row counts once, also when the next letter was opened before', () => {
  const fresh = run(teach(reach('king'), ['ing']), EAT);
  expect(run(fresh.state, EAT)).toEqual({
    state: fresh.state,
    events: [{ type: 'refused', reason: 'closed' }],
  });
  const back = run(reach('wax', TRAP), EAT).state;
  const again = run(teach(back, GOOD), EAT).state;
  expect(letter(again)?.id).toBe('wax');
  expect(run(again, EAT).state).toEqual(again);
});

// A tiny seeded generator, so a failing run can be repeated.
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};

function followHints(s: N1State): N1State {
  for (let i = 0; i < 40; i++) {
    const h = hint(s);
    if (!h) return s;
    s = run(s, ...(h.drop ? [drop(h.drop)] : []), tear(h.tear)).state;
  }
  throw new Error('hints never settle');
}

test('following hints from any starting pieces passes every letter', () => {
  for (const id of ['king', 'boat'])
    for (let seed = 0; seed < 25; seed++) {
      const rng = seeded(seed);
      const fresh = reach(id);
      const l = letter(fresh);
      const all = (l?.text.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => w.length > 1);
      const pieces = Array.from({ length: l?.pockets ?? 0 }, () => all[(rng() * all.length) | 0]);
      let s = followHints(teach(fresh, pieces as string[]));
      expect(bites(s)).toBeLessThanOrEqual(l?.limit ?? 0);
      if (id !== 'boat') continue;
      s = run(s, EAT, OPEN).state; // the hint also thinks of the wax letter
      expect(bites(s), `seed ${seed}: ${s.pieces}`).toBeLessThanOrEqual(waxLimit);
    }
});

test('hints rescue the trap after the wax letter fails', () => {
  const s = followHints(run(reach('wax', TRAP), EAT).state);
  expect(s.asleep).toBe(false);
  expect(letter(run(s, EAT, OPEN, EAT).state)?.id).toBe('island');
});

test('no hint on a closed or locked letter', () => {
  expect(hint(run(start(), tear('light')).state)).toBeNull();
  expect(hint(reach('wax'))).toBeNull();
});

test('300 random sessions never break the rules', () => {
  for (let seed = 0; seed < 300; seed++) {
    const rng = seeded(seed);
    let s = start();
    for (let i = 0; i < 80 && s.phase !== 'done'; i++) {
      const l = letter(s);
      const text = (l?.text ?? '').toLowerCase().split(' ')[(rng() * 12) | 0] ?? '';
      const from = (rng() * text.length) | 0;
      const dice = rng();
      const action: N1Action =
        dice < 0.5
          ? tear(text.slice(from, from + 1 + ((rng() * 8) | 0)))
          : dice < 0.65
            ? drop(s.pieces[(rng() * s.pieces.length) | 0] ?? 'x')
            : dice < 0.85
              ? EAT
              : OPEN;
      const wasWax = l?.id === 'wax' && action.type === 'eat' && s.phase === 'reading';
      const spent = bites(s);
      s = run(s, action).state;
      expect(s.pieces.length).toBeLessThanOrEqual(letter(s)?.pockets ?? 0);
      if (wasWax && letter(s)?.id === 'island') expect(spent).toBeLessThanOrEqual(waxLimit);
    }
  }
});

test('coming back starts the same letter exactly as it first arrived', () => {
  let state = run(start(), tear('house'), { type: 'open' }, tear('ing')).state;
  const seen: number[] = [];
  for (const pieces of [['ing'], GOOD, GOOD]) {
    state = { ...state, pieces };
    state = run(state, { type: 'eat' }).state;
    if (state.phase !== 'mail') break;
    expect({ ...resume(state.index, state.pieces), opened: state.opened }).toEqual(state);
    seen.push(state.index);
    state = run(state, { type: 'open' }).state;
  }
  expect(seen).toEqual([2, 3, 4]);
  expect(resume(0, [])).toEqual(start());
});

test('it is out of the bag only after the boat letter', () => {
  expect(LETTERS.map((l, i) => [l.id, isOut(i)])).toEqual([
    ['scrap', false],
    ['king', false],
    ['boat', false],
    ['wax', true],
    ['island', true],
  ]);
});
