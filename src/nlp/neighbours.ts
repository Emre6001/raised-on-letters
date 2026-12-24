import { words } from './ngram';

/** How far away a word may stand and still be company. */
const REACH = 2;

/** For every word: its neighbours, and how surprising each one is (positive PMI). */
export type Neighbours = ReadonlyMap<string, ReadonlyMap<string, number>>;

/** Counts who stands beside whom, never across the end of a sentence. */
export function train(letters: readonly string[]): Neighbours {
  const counts = new Map<string, Map<string, number>>();
  for (const letter of letters) {
    const line = words(letter);
    line.forEach((word, i) => {
      if (isEnd(word)) return;
      const beside = counts.get(word) ?? new Map<string, number>();
      counts.set(word, beside);
      for (const step of [-1, 1])
        for (let j = i + step; Math.abs(j - i) <= REACH; j += step) {
          const other = line[j];
          if (other === undefined || isEnd(other)) break;
          beside.set(other, (beside.get(other) ?? 0) + 1);
        }
    });
  }
  const often = new Map([...counts].map(([word, beside]) => [word, sum(beside.values())]));
  const all = sum(often.values());
  return new Map(
    [...counts].map(([word, beside]) => {
      const weights = [...beside].map(([other, together]): [string, number] => [
        other,
        Math.log((together * all) / ((often.get(word) ?? 0) * (often.get(other) ?? 0))),
      ]);
      return [word, new Map(weights.filter(([, weight]) => weight > 0))];
    }),
  );
}

/** From 0, no company in common, to 1, the same company (cosine similarity). */
export function alike(m: Neighbours, a: string, b: string): number {
  const [one, two] = [m.get(a.toLowerCase()), m.get(b.toLowerCase())];
  if (!one?.size || !two?.size) return 0;
  const shared = sum([...one].map(([word, weight]) => weight * (two.get(word) ?? 0)));
  return shared / (length(one) * length(two));
}

export function nearest(m: Neighbours, word: string, among: readonly string[]) {
  let best = { word: among[0] ?? '', score: 0 };
  for (const other of among) {
    const score = alike(m, word, other);
    if (score > best.score) best = { word: other, score };
  }
  return best;
}

const isEnd = (word: string) => /^[.!?]/.test(word);
const sum = (numbers: Iterable<number>) => [...numbers].reduce((a, b) => a + b, 0);
const length = (weights: ReadonlyMap<string, number>) => Math.hypot(...weights.values());
