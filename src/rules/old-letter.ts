import content from '../../content/old-letter.json';
import { LETTERS } from './night1';

/** A word of the old letter. `open` is an ending nobody can read yet. */
export type Part = { island: string; meaning?: string; open?: string };

const finds: Record<string, { meaning: string; open?: string }> = content.finds;
const pieces =
  LETTERS.find((l) => l.id === 'island')
    ?.text.split(/(\p{L}+)/u)
    .filter(Boolean) ?? [];
const isWord = (piece: string) => /^\p{L}/u.test(piece);

/** The letter in order, with what the player has found. Marks and spaces are plain texts. */
export const partsOf = (found: readonly string[]): (Part | string)[] =>
  pieces.map((p) => (isWord(p) ? { island: p, ...(found.includes(p) ? finds[p] : {}) } : p));

export function countOf(found: readonly string[]) {
  const words = partsOf(found).filter((p) => typeof p !== 'string');
  return { found: words.filter((p) => p.meaning).length, all: words.length };
}
