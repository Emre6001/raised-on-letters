import content from '../../content/old-letter.json';
import { LETTERS } from './night1';

/** A word of the old letter. `open` is an ending nobody can read yet. */
export type Part = { island: string; meaning?: string; open?: string };

type Find = { meaning: string; open?: string; full?: string };
const finds: Record<string, Find> = content.finds;
/** The words that end in -en. The desk explains that ending, so it finds them all at once. */
export const ENDING_WORDS: readonly string[] = Object.keys(finds);
const pieces =
  LETTERS.find((l) => l.id === 'island')
    ?.text.split(/(\p{L}+)/u)
    .filter(Boolean) ?? [];
const isWord = (piece: string) => /^\p{L}/u.test(piece);

/** The letter in order, with what the player has found. Marks and spaces are plain texts. */
export const partsOf = (found: readonly string[]): (Part | string)[] =>
  pieces.map((p) => (isWord(p) ? { island: p, ...read(p, found) } : p));

function read(island: string, found: readonly string[]): Omit<Part, 'island'> {
  const word = island.toLowerCase();
  const find = found.includes(word) ? finds[word] : undefined;
  if (!find) return {};
  const { meaning, open, full } = find;
  if (open && full && found.includes(content.ending)) return { meaning: full };
  const capital = word === island ? meaning : meaning.charAt(0).toUpperCase() + meaning.slice(1);
  return { meaning: capital, ...(open ? { open } : {}) };
}

export function countOf(found: readonly string[]) {
  const words = partsOf(found).filter((p) => typeof p !== 'string');
  return { found: words.filter((p) => p.meaning).length, all: words.length };
}
