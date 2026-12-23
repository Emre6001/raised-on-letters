import content from '../../content/creature.json';
import { train, words, writeLine } from '../nlp/ngram';
import { pick } from '../nlp/rng';
import { dials, type Quirk } from '../rules/quirks';

const MAX_TEXT = 300;
const MAX_WORD = 14;

/** Text a player writes for the creature to grow up on. */
export function checkPlayerText(
  s: string,
): { ok: true; text: string } | { ok: false; say: string } {
  let text = '';
  for (const character of s.trim()) {
    if (text.length + character.length > MAX_TEXT) break;
    text += character;
  }
  text = text.trim();
  return words(text).some((w) => w !== '.')
    ? { ok: true, text }
    : { ok: false, say: content.needsWords };
}

/** Before it knows sentences, it plays with its pieces: two of them, joined into a new word. */
export function babble(
  pieces: readonly string[],
  eaten: readonly string[],
  rng: () => number,
): string {
  const real = new Set(eaten.flatMap(words));
  const fresh = (list: string[]) => list.filter((w) => !real.has(w) && w.length <= MAX_WORD);
  const long = pieces.filter((p) => p.length > 3);
  const pairs = (first: readonly string[]) =>
    fresh(first.flatMap((a) => pieces.filter((b) => b !== a && b !== 'the').map((b) => a + b)));
  for (const list of [pairs(long), pairs(pieces), fresh(pieces.map((p) => p + p)), [...pieces]]) {
    const word = pick(list, rng);
    if (word) return word;
  }
  return content.hum;
}

/** Its first words: a small model that has read only the player's note, set the way its quirk is. */
export function fromNote(note: string, quirk: Quirk, rng: () => number): string {
  const { memory, daringStart } = dials(quirk);
  const model = train([note]);
  return writeLine(model, { memory: memory[0], daring: daringStart, rng, maxWords: 5 }).text;
}
