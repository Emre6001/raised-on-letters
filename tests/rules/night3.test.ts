import { describe, expect, test } from 'vitest';
import night2 from '../../content/night2.json';
import content from '../../content/night3.json';
import { alike, train } from '../../src/nlp/neighbours';
import {
  act3,
  calls,
  hint3,
  leans,
  type N3Action,
  type N3State,
  startNight3,
  taught,
} from '../../src/rules/night3';

const at = (step: N3State['step'], seed = 1) => startNight3({ seed, step });
const feed = (clues: number[]) => act3(at('feed'), { type: 'feed', clues });
const types = (r: ReturnType<typeof act3>) => r.events.map((e) => e.type);
const pairs = content.clues.flatMap((_, a) =>
  content.clues.slice(a + 1).map((_, i) => [a, a + 1 + i]),
);
const piles = Array.from({ length: 2 ** content.pile.length }, (_, bits) =>
  content.pile.flatMap((_, i) => (bits & (1 << i) ? [i] : [])),
);
const isLevel = (given: number[]) =>
  Object.values(leans(given)).every((l) => Math.abs(l) <= content.level);
const give = (s: N3State, letters: number[]) =>
  letters.reduce((now, letter) => act3(now, { type: 'give', letter }).state, s);

describe('the shelves', () => {
  test('every word is closest to its own shelf', () => {
    const m = train([...night2.diet, ...content.diet]);
    content.shelves.forEach((shelf, home) => {
      for (const word of shelf) {
        const close = content.shelves.map((other) => {
          const rest = other.filter((w) => w !== word);
          return rest.reduce((sum, w) => sum + alike(m, word, w), 0) / rest.length;
        });
        expect(close.indexOf(Math.max(...close)), word).toBe(home);
      }
    });
  });

  test('a wrong shelf is only tried, the right one goes on', () => {
    const wrong = act3(at('shelf'), { type: 'shelve', shelf: 1 });
    expect(types(wrong)).toEqual(['tried']);
    expect(wrong.state.passed).toBe(false);
    const right = act3(wrong.state, { type: 'shelve', shelf: 0 });
    expect(types(right)).toEqual(['tried', 'passed']);
    expect(act3(right.state, { type: 'continue' }).state.step).toBe('feed');
  });

  test('it only ever says a word that is on the shelf', () => {
    const said = new Set<string>();
    for (let seed = 0; seed < 100; seed++)
      content.shelves.forEach((shelf, i) => {
        const word = act3(at('shelf', seed), { type: 'shelve', shelf: i }).events[0]?.word ?? '';
        expect(shelf).toContain(word);
        said.add(word);
      });
    expect(said.size).toBe(content.shelves.flat().length);
  });

  test('a shelf that is not there changes nothing', () => {
    const s = at('shelf');
    expect(act3(s, { type: 'shelve', shelf: 7 })).toEqual({ state: s, events: [] });
  });
});

describe('the unknown word', () => {
  test('exactly three pairs make it sure, and each says sea', () => {
    const sure = pairs.filter((clues) => feed(clues).state.passed);
    expect(sure).toEqual([
      [1, 3],
      [1, 5],
      [3, 5],
    ]);
    for (const clues of sure) {
      expect(feed(clues).state.guess.word).toBe('sea');
      expect(types(feed(clues))).toEqual(['sure', 'passed']);
    }
  });

  test('no other pair comes near the limit', () => {
    for (const clues of pairs) {
      const { state, events } = feed(clues);
      if (state.passed) continue;
      expect(events[0]?.type).toBe('shrugged');
      expect(state.guess.score, String(clues)).toBeLessThan(content.sure - 0.05);
    }
  });

  test('the order of the letters does not matter', () =>
    expect(feed([5, 3]).state.guess).toEqual(feed([3, 5]).state.guess));

  test('it needs two different letters', () => {
    const s = at('feed');
    for (const clues of [[], [1], [1, 1], [1, 3, 5], [1, 9]])
      expect(act3(s, { type: 'feed', clues }), String(clues)).toEqual({ state: s, events: [] });
  });
});

describe('the unfair shelf', () => {
  test('it starts unfair', () => {
    const l = leans([]);
    expect(l.nurse).toBeCloseTo(0.103, 2);
    expect(l.weaver).toBeCloseTo(0.103, 2);
    expect(l.captain).toBeCloseTo(-0.062, 2);
    expect(l.doctor).toBeCloseTo(-0.089, 2);
    expect(content.jobs.map((job) => calls(job, []))).toEqual(['she', 'she', 'he', 'he']);
  });

  test('more of the same mail does not help', () => {
    const r = act3(at('level'), { type: 'give', letter: 3 });
    expect(types(r)).toEqual(['unmoved']);
    const before = leans([]);
    for (const [job, lean] of Object.entries(leans([3]))) {
      expect(Math.abs(lean)).toBeGreaterThan(content.level);
      expect(Math.abs(lean - (before[job] ?? 0))).toBeLessThan(content.visible);
    }
  });

  test('12 of the 64 piles level it, and the smallest have three letters', () => {
    const level = piles.filter(isLevel);
    expect(level.length).toBe(12);
    expect(level.filter((p) => p.length <= 3)).toEqual([
      [1, 2, 4],
      [1, 4, 5],
    ]);
  });

  test('all six letters level it, so nobody can get stuck', () => {
    expect(isLevel([0, 1, 2, 3, 4, 5])).toBe(true);
    expect(give(at('level'), [0, 1, 2, 3, 5, 4]).passed).toBe(true);
  });

  test('level means that it calls nobody he or she', () => {
    for (const job of content.jobs) expect(calls(job, [1, 2, 4])).toBeNull();
  });

  test('a letter can be taken back, and pressing twice counts once', () => {
    const one = give(at('level'), [1]);
    expect(act3(one, { type: 'give', letter: 1 })).toEqual({ state: one, events: [] });
    const none = act3(one, { type: 'takeBack', letter: 1 });
    expect(none.state.given).toEqual([]);
    expect(types(none)).toEqual(['moved']);
    expect(act3(none.state, { type: 'takeBack', letter: 1 }).events).toEqual([]);
  });

  test('once it is level, only going on is left', () => {
    const s = give(at('level'), [1, 2, 4]);
    expect(s.passed).toBe(true);
    for (const a of [
      { type: 'give', letter: 0 },
      { type: 'takeBack', letter: 1 },
    ] as N3Action[])
      expect(act3(s, a)).toEqual({ state: s, events: [] });
    expect(act3(s, { type: 'continue' }).state.step).toBe('done');
  });

  test('the letters that taught it have the job and he or she in one sentence', () => {
    expect(taught('doctor', [])).toEqual([content.diet[3]]);
    expect(taught('doctor', [0, 5])).toEqual([content.diet[3], content.pile[5]]);
    // The harbour's captain never stands beside he or she
    expect(taught('captain', [])).toEqual([content.diet[1]]);
  });
});

describe('hints', () => {
  test('they get plainer', () =>
    expect([0, 1, 2, 3].map((asked) => hint3(at('feed'), asked).level)).toEqual([1, 2, 3, 3]));

  test('following them alone solves the whole night', () => {
    let s = at('shelf');
    let presses = 0;
    while (s.step !== 'done' && presses < 12) {
      const h = hint3(s, 2);
      const a: N3Action = s.passed
        ? { type: 'continue' }
        : s.step === 'shelf'
          ? { type: 'shelve', shelf: h.shelf ?? -1 }
          : s.step === 'feed'
            ? { type: 'feed', clues: h.clues ?? [] }
            : { type: 'give', letter: h.letter ?? -1 };
      s = act3(s, a).state;
      presses++;
    }
    expect(s.step).toBe('done');
    expect(presses).toBe(8);
  });

  test('whatever was given before, the hints still level it', () => {
    for (const pile of piles) {
      let s = give(at('level'), pile);
      for (let i = 0; i < 6 && !s.passed; i++)
        s = act3(s, { type: 'give', letter: hint3(s, 2).letter ?? -1 }).state;
      expect(s.passed, String(pile)).toBe(true);
    }
  });
});
