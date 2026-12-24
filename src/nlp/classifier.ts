import { words } from './ngram';

/** Added to every count, so that a new word never rules a tray out. */
export const SMOOTH = 0.2;

export type Sorter = {
  trays: readonly string[];
  /** For every word it knows: ln of how likely it is in each tray, in the order of `trays`. */
  likely: ReadonlyMap<string, readonly number[]>;
};
export type Sorted = {
  /** Null when it knows none of the words. */
  tray: string | null;
  scores: number[];
  /** The words that spoke for the tray, the strongest first. */
  reasons: { word: string; weight: number }[];
};

/** Every word of a text once, without marks and numbers. */
export const bag = (text: string): Set<string> => new Set(words(text).filter((w) => w !== '.'));

const sum = (numbers: readonly number[]) => numbers.reduce((a, b) => a + b, 0);

/** Naive Bayes: counts in how many emails of each tray a word stands. */
export function train(mail: readonly { tray: string; words: ReadonlySet<string> }[]): Sorter {
  const trays = [...new Set(mail.map((m) => m.tray))].sort();
  const counts = new Map<string, number[]>();
  for (const m of mail)
    for (const word of m.words) {
      const row = counts.get(word) ?? trays.map(() => 0);
      row[trays.indexOf(m.tray)] = (row[trays.indexOf(m.tray)] ?? 0) + 1;
      counts.set(word, row);
    }
  const all = trays.map((_, t) => sum([...counts.values()].map((row) => row[t] ?? 0)));
  const likely = [...counts].map(([word, row]): [string, number[]] => [
    word,
    row.map((n, t) => Math.log((n + SMOOTH) / ((all[t] ?? 0) + SMOOTH * counts.size))),
  ]);
  return { trays, likely: new Map(likely) };
}

/** Every known word votes. No tray has an advantage at the start. */
export function sort(m: Sorter, said: Iterable<string>): Sorted {
  const votes = [...said].flatMap((word) => {
    const likely = m.likely.get(word);
    return likely ? [{ word, likely }] : [];
  });
  const scores = m.trays.map((_, t) => sum(votes.map((v) => v.likely[t] ?? 0)));
  if (!votes.length) return { tray: null, scores, reasons: [] };
  const [best = 0, second = best] = m.trays
    .map((_, t) => t)
    .sort((a, b) => (scores[b] ?? 0) - (scores[a] ?? 0));
  const reasons = votes
    .map((v) => ({ word: v.word, weight: (v.likely[best] ?? 0) - (v.likely[second] ?? 0) }))
    .filter((r) => r.weight > 0)
    .sort((a, b) => b.weight - a.weight || (a.word < b.word ? -1 : 1));
  return { tray: m.trays[best] ?? null, scores, reasons };
}
