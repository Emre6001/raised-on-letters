import content from '../../content/night1.json';
import { cost, findAll, normalize, split } from '../nlp/pieces';

export type Mail = {
  to: string[];
  reason: string;
  year: number;
  wax: boolean;
  old: boolean;
  say: string;
};

export type Letter = {
  id: string;
  text: string;
  pockets: number;
  limit: number | null;
  locked: boolean;
  mail: Mail | null;
  say: string;
};

export type N1State = {
  index: number;
  pieces: string[];
  /** Letters whose envelope has been cut already. */
  opened: string[];
  asleep: boolean;
  /** The wax letter failed, so on the practice letter everything is measured against the wax letter. */
  sentBack: boolean;
  phase: 'scrap' | 'mail' | 'reading' | 'done';
};

export type N1Action =
  | { type: 'open' }
  | { type: 'tear'; text: string }
  | { type: 'drop'; piece: string }
  | { type: 'eat' };

export type Refusal =
  'closed' | 'asleep' | 'wax' | 'language' | 'short' | 'absent' | 'known' | 'full';

export type N1Event =
  | { type: 'tore'; piece: string; count: number }
  | { type: 'dropped'; piece: string }
  | { type: 'refused'; reason: Refusal }
  | { type: 'ate' | 'dawn'; bites: number }
  | {
      type:
        | 'opened'
        | 'fellAsleep'
        | 'wokeUp'
        | 'choked'
        | 'nextLetter'
        | 'climbedOut'
        | 'finished';
    };

export type N1Result = { state: N1State; events: N1Event[] };

export const LETTERS: readonly Letter[] = content.letters;

const at = (id: string) => LETTERS.findIndex((l) => l.id === id);
const PRACTICE = at('boat');
const WAX = LETTERS[at('wax')] as Letter;

export const letterOf = (s: N1State): Letter => LETTERS[s.index] as Letter;

/** The letter its pieces are measured against: the one on the desk, or the wax letter it failed. */
export const goalOf = (s: N1State): Letter => (s.sentBack ? WAX : letterOf(s));

export const start = (): N1State => ({
  index: 0,
  pieces: [],
  opened: [],
  asleep: false,
  sentBack: false,
  phase: 'scrap',
});

/** Whether it has left the mail bag by the time this letter arrives. */
export const isOut = (index: number) => index > PRACTICE;

/** The state in which a letter first arrives, for a player who comes back later. */
export const resume = (index: number, pieces: readonly string[]): N1State =>
  index ? { ...start(), index, pieces: [...pieces], phase: 'mail' } : start();

const refuse = (state: N1State, reason: Refusal): N1Result => ({
  state,
  events: [{ type: 'refused', reason }],
});

/** Whether it would finish before dawn. */
export const inTime = (s: N1State) => {
  const { limit, text } = goalOf(s);
  return limit === null || cost(text, s.pieces) <= limit;
};

/** New pieces may be good enough to wake it. */
function withPieces(s: N1State, pieces: string[], event: N1Event): N1Result {
  const state = { ...s, pieces };
  if (!s.asleep || !inTime(state)) return { state, events: [event] };
  return {
    state: { ...state, asleep: false },
    events: [event, { type: 'wokeUp' }],
  };
}

const toNext = (s: N1State): N1State => ({ ...s, index: s.index + 1, phase: 'mail' });

function tear(s: N1State, text: string): N1Result {
  const { text: letter, pockets } = letterOf(s);
  const piece = normalize(text);
  if (piece.length < 2) return refuse(s, 'short');
  if (!findAll(letter, piece).length) return refuse(s, 'absent');
  if (s.pieces.includes(piece)) return refuse(s, 'known');
  if (s.pieces.length >= pockets) return refuse(s, 'full');

  const pieces = [...s.pieces, piece];
  const count = letter
    .split(' ')
    .flatMap((word) => split(word, pieces).parts)
    .filter((part) => part.piece === piece).length;
  const tore: N1Event = { type: 'tore', piece, count };
  if (s.phase === 'scrap') return { state: toNext(s), events: [tore, { type: 'nextLetter' }] };
  return withPieces(s, pieces, tore);
}

function eat(s: N1State): N1Result {
  if (s.asleep) return refuse(s, 'asleep');
  // It has eaten the practice letter already
  if (s.sentBack)
    return { state: { ...toNext(s), sentBack: false }, events: [{ type: 'nextLetter' }] };
  const { id, text, limit } = letterOf(s);
  if (id === 'island')
    return { state: { ...s, phase: 'done' }, events: [{ type: 'choked' }, { type: 'finished' }] };

  if (!inTime(s)) {
    const events: N1Event[] = [
      { type: 'dawn', bites: (limit as number) + 1 },
      { type: 'fellAsleep' },
    ];
    if (id !== 'wax') return { state: { ...s, asleep: true }, events };
    // Nothing on the wax letter can be changed, so it goes back to where pieces can be swapped.
    return {
      state: { ...s, index: PRACTICE, asleep: true, sentBack: true },
      events: [...events, { type: 'nextLetter' }],
    };
  }
  const events: N1Event[] = [{ type: 'ate', bites: cost(text, s.pieces) }];
  if (id === 'boat') events.push({ type: 'climbedOut' });
  return { state: toNext(s), events: [...events, { type: 'nextLetter' }] };
}

export function act(s: N1State, a: N1Action): N1Result {
  const { id, locked } = letterOf(s);
  if (a.type === 'open') {
    if (s.phase !== 'mail') return refuse(s, 'closed');
    const opened = s.opened.includes(id) ? s.opened : [...s.opened, id];
    return { state: { ...s, opened, phase: 'reading' }, events: [{ type: 'opened' }] };
  }
  if (s.phase === 'scrap' && a.type === 'tear') return tear(s, a.text);
  if (s.phase !== 'reading') return refuse(s, 'closed');
  if (a.type === 'eat') return eat(s);
  if (locked) return refuse(s, id === 'island' ? 'language' : 'wax');
  if (a.type === 'tear') return tear(s, a.text);
  if (!s.pieces.includes(a.piece)) return refuse(s, 'absent');
  return withPieces(
    s,
    s.pieces.filter((p) => p !== a.piece),
    { type: 'dropped', piece: a.piece },
  );
}

/** Bites a piece saves on the letter that counts: what it saves now, or would save if it were added. */
export function savings(s: N1State, piece: string): number {
  const { text } = goalOf(s);
  const without = s.pieces.filter((p) => p !== piece);
  return cost(text, without) - cost(text, [...without, piece]);
}

function candidates(text: string): Set<string> {
  const found = new Set<string>();
  for (const word of text.split(' ').map(normalize))
    for (let from = 0; from < word.length; from++)
      for (let to = from + 2; to <= word.length; to++) found.add(word.slice(from, to));
  return found;
}

/** Picks the piece that saves most, then the next, until the pockets are full. */
function greedyPieces(letter: Letter, texts: string): string[] {
  const pieces: string[] = [];
  const all = candidates(letter.text);
  while (pieces.length < letter.pockets) {
    let best = '';
    let bestCost = cost(texts, pieces);
    for (const piece of all) {
      const c = cost(texts, [...pieces, piece]);
      if (c < bestCost || (best && c === bestCost && piece.length < best.length)) {
        best = piece;
        bestCost = c;
      }
    }
    if (!best) break;
    pieces.push(best);
  }
  return pieces;
}

const goals = new Map<string, string[]>();

/**
 * One step towards pieces that are known to work, or null when the pieces it has already do.
 * Improving one piece at a time is not enough: three long words can be a dead end.
 */
export function hint(s: N1State): { drop: string | null; tear: string } | null {
  const letter = letterOf(s);
  if (s.phase !== 'reading' || letter.locked) return null;

  // On the practice letter the hint also thinks of the wax letter, or it would teach the trap.
  const ahead = letter.id === 'boat';
  if (inTime(s) && (!ahead || cost(WAX.text, s.pieces) <= (WAX.limit as number))) return null;

  const texts = ahead ? `${letter.text} ${WAX.text}` : letter.text;
  const goal = goals.get(letter.id) ?? greedyPieces(letter, texts);
  goals.set(letter.id, goal);

  const next = goal.find((piece) => !s.pieces.includes(piece));
  if (!next) return null;
  if (s.pieces.length < letter.pockets) return { drop: null, tear: next };

  const without = (piece: string) =>
    cost(
      texts,
      s.pieces.filter((p) => p !== piece),
    );
  const [drop = null] = s.pieces
    .filter((piece) => !goal.includes(piece))
    .sort((a, b) => without(a) - without(b));
  return { drop, tear: next };
}
