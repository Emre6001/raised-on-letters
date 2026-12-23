/**
 * Reading a word as the fewest pieces.
 *
 * A reader knows some pieces ("light", "ing"). Every known piece is one bite, and every other
 * letter is one bite. This finds the cheapest way to read a word. Real subword tokenizers also
 * split words with a fixed vocabulary, but choose differently: BPE repeats the merges it learned,
 * and WordPiece takes the longest piece that fits.
 */

export type Part = { text: string; start: number; piece: string | null };

const LETTER = /[\p{L}']/u;

// One output character per input character, so positions in the result match the original.
// ("İ".toLowerCase() is two characters long.)
const lower = (s: string) =>
  Array.from({ length: s.length }, (_, i) => {
    const c = s.charAt(i).toLowerCase();
    return c.length === 1 ? c : c.charAt(0);
  }).join('');

export const normalize = (s: string): string => lower(s).replace(/[^\p{L}']/gu, '');

const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean);

export function split(word: string, pieces: readonly string[]): { cost: number; parts: Part[] } {
  const text = lower(word);
  type Best = { cost: number; from: number; piece: string | null };
  // best[i] is the cheapest way to read the first i characters
  const best: Best[] = [{ cost: 0, from: 0, piece: null }];

  for (let end = 1; end <= text.length; end++) {
    const before = best[end - 1] as Best;
    let choice: Best = {
      cost: before.cost + (LETTER.test(text.charAt(end - 1)) ? 1 : 0),
      from: end - 1,
      piece: null,
    };
    for (const piece of pieces) {
      const from = end - piece.length;
      if (!piece || from < 0 || !text.startsWith(piece, from)) continue;
      const cost = (best[from] as Best).cost + 1;
      if (cost < choice.cost) choice = { cost, from, piece };
    }
    best.push(choice);
  }

  const parts: Part[] = [];
  for (let end = text.length; end > 0; ) {
    const { from, piece } = best[end] as Best;
    parts.unshift({ text: word.slice(from, end), start: from, piece });
    end = from;
  }
  return { cost: (best[text.length] as Best).cost, parts };
}

export const cost = (text: string, pieces: readonly string[]): number =>
  wordsOf(text).reduce((sum, word) => sum + split(word, pieces).cost, 0);

export function findAll(text: string, piece: string): { word: number; start: number }[] {
  if (!piece) return [];
  return wordsOf(text).flatMap((raw, word) => {
    const found: { word: number; start: number }[] = [];
    const w = lower(raw);
    for (let at = w.indexOf(piece); at >= 0; at = w.indexOf(piece, at + piece.length))
      found.push({ word, start: at });
    return found;
  });
}
