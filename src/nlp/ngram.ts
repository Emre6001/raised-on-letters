/**
 * A word model that counts. It remembers which word came after which words, for every memory
 * length up to four. To write, it chooses the next word by those counts.
 */

export type Option = { word: string; count: number };
export type Model = {
  /** Every word it has met, in a fixed order so that a seed always gives the same line. */
  known: string[];
  /** after[k]: the last k words, joined, to how often each word came next. */
  after: Map<string, Map<string, number>>[];
};

const START = '^';
/** A tiny chance for words never seen here, so a daring creature can surprise. */
export const UNSEEN = 0.002;

/** Turkish has two letters i. "I" becomes "ı" only when the text is clearly Turkish. */
const isTurkish = (text: string) => /[ıİ]/.test(text) && !/(?<!\p{L})I(?!\p{L})/u.test(text);

export function words(text: string): string[] {
  const lower = isTurkish(text) ? text.toLocaleLowerCase('tr') : text.toLowerCase();
  const found = lower.normalize('NFC').match(/\p{L}+(?:['’]\p{L}+)*|[.!?]+/gu) ?? [];
  return found.map((w) => (/^[.!?]/.test(w) ? '.' : w));
}

const contextKey = (before: readonly string[], memory: number) =>
  [...Array<string>(memory).fill(START), ...before].slice(-memory).join(' ');

export function train(texts: readonly string[], maxMemory = 4): Model {
  const after = Array.from({ length: maxMemory + 1 }, () => new Map<string, Map<string, number>>());
  const known = new Set<string>();
  for (const text of texts) {
    const said = words(text);
    said.forEach((word, i) => {
      known.add(word);
      for (let memory = 1; memory <= maxMemory; memory++) {
        const table = after[memory] as Map<string, Map<string, number>>;
        const key = contextKey(said.slice(0, i), memory);
        const next = table.get(key) ?? new Map<string, number>();
        next.set(word, (next.get(word) ?? 0) + 1);
        table.set(key, next);
      }
    });
  }
  return { known: [...known].sort(), after };
}

const nextCounts = (m: Model, before: readonly string[], memory: number) =>
  m.after[memory]?.get(contextKey(before, memory));

/** What came next in everything it has read, most frequent first. */
export function options(m: Model, before: readonly string[], memory: number): Option[] {
  return [...(nextCounts(m, before, memory) ?? [])]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || (a.word < b.word ? -1 : 1));
}

/** The most frequent next word, or null when it has no idea or cannot decide. */
export function guess(m: Model, before: readonly string[], memory: number): string | null {
  const [first, second] = options(m, before, memory);
  return first && first.count !== second?.count ? first.word : null;
}

/**
 * Writes a line. Low daring nearly always takes the most frequent next word, high daring gives
 * rare words a chance. `broken` counts neighbours that never stood together in what it read.
 */
export function writeLine(
  m: Model,
  o: { memory: number; daring: number; rng: () => number; maxWords?: number },
): { text: string; broken: number } {
  const line: string[] = [];
  const sharpness = 1 / Math.max(o.daring, 0.01);
  let broken = 0;
  while (line.length < (o.maxWords ?? 12)) {
    const choices = line.length < 3 ? m.known.filter((w) => w !== '.') : m.known;
    if (!choices.length) break;
    const counts = nextCounts(m, line, o.memory);
    const chances = choices.map((w) => (counts?.get(w) ?? 0) + UNSEEN);
    const highest = Math.max(...chances);
    const weights = chances.map((c) => (c / highest) ** sharpness);
    let left = o.rng() * weights.reduce((a, b) => a + b, 0);
    const at = weights.findIndex((w) => {
      left -= w;
      return left < 0;
    });
    const word = choices[at < 0 ? choices.length - 1 : at] as string;
    if (word === '.') break;
    if (!nextCounts(m, line, 1)?.has(word)) broken++;
    line.push(word);
  }
  return { text: line.join(' '), broken };
}
