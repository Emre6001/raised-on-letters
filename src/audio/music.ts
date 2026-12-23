import { makeRng } from '../nlp/rng';

/**
 * The game's one tune: a slow waltz in G. Its melody has more notes every night.
 * Only single notes with air between them, never a sound that lasts.
 */

export type Note = { beat: number; note: number; melody: boolean };

export const BEAT = 0.92;
export const BEATS = 3;
/** Bars with music, and then bars of silence before it starts again. */
export const BARS = 16;
export const ROUND = 20;

// Notes are numbered like piano keys in MIDI: 60 is the C in the middle
const G = [43, 50, 59];
const EM = [40, 47, 55];
const C = [48, 55, 64];
const D = [50, 57, 66];
const CHORDS = [G, G, EM, EM, C, C, D, D, G, EM, C, D, C, D, G, G];

/** Bar, beat, note, and the first night it is heard. */
const MELODY: [number, number, number, number][] = [
  [0, 0, 74, 1],
  [0, 2, 76, 3],
  [1, 0, 74, 3],
  [1, 2, 71, 2],
  [2, 0, 67, 1],
  [2, 2, 69, 4],
  [3, 0, 71, 2],
  [4, 0, 72, 2],
  [4, 1, 74, 5],
  [4, 2, 76, 4],
  [5, 0, 79, 1],
  [6, 0, 78, 3],
  [6, 2, 76, 5],
  [7, 0, 74, 1],
  [7, 2, 69, 4],
  [8, 0, 74, 1],
  [8, 2, 71, 3],
  [9, 0, 71, 2],
  [9, 2, 67, 4],
  [10, 0, 76, 1],
  [10, 2, 74, 3],
  [11, 0, 69, 1],
  [11, 1, 71, 5],
  [11, 2, 74, 4],
  [12, 0, 72, 2],
  [12, 2, 76, 3],
  [13, 0, 78, 2],
  [13, 2, 69, 4],
  [14, 0, 79, 1],
];

/** The order in which the notes of a chord are played, one for each beat. */
const WAYS = [
  [0, 1, 2],
  [0, 2, 1],
  [0, null, 2],
  [0, 1, null],
];

/** The notes of a bar, counted from the start of the music. */
export function bar(n: number, night: number): Note[] {
  const at = n % ROUND;
  const chord = CHORDS[at];
  if (!chord) return [];
  const way = WAYS[Math.floor(makeRng(n + 1)() * WAYS.length)] ?? [];
  const low = way.flatMap((i, beat) =>
    i === null ? [] : [{ beat, note: chord[i] as number, melody: false }],
  );
  const high = MELODY.filter(([b, , , from]) => b === at && from <= night);
  return [...low, ...high.map(([, beat, note]) => ({ beat, note, melody: true }))];
}
