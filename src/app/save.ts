import { CHANNELS, type Switches } from '../audio/sound';
import { checkSaved, type SavedCreature } from '../creature/creature';
import { isOut, LETTERS } from '../rules/night1';

export type Night = 1 | 2 | 3 | 4;
export type Save = {
  version: 3;
  seed: number;
  creature: SavedCreature | null;
  /** The night being played, or the one that comes next. */
  night: Night;
  /** The furthest night so far. Playing an old night again does not change it. */
  reached: Night;
  /** The step inside the night. In Night 1 it is the letter that arrives next. */
  letter: number;
  pieces: string[];
  eaten: string[];
  bestLine: string;
  /** The words of the old letter the player has found. */
  found: string[];
  /** Which of the three sound switches are on. */
  sound: Switches;
  /** Less motion. Null follows the device. */
  calm: boolean | null;
};

const KEY = 'raised-on-letters';

export const fresh = (): Save => ({
  version: 3,
  seed: Date.now() % 2 ** 31,
  creature: null,
  night: 1,
  reached: 1,
  letter: 0,
  pieces: [],
  eaten: [],
  bestLine: '',
  found: [],
  sound: { voices: true, effects: true, music: true },
  calm: null,
});

const isTexts = (list: unknown): list is string[] =>
  Array.isArray(list) && list.every((t) => typeof t === 'string');

type Older = Omit<Save, 'version' | 'night' | 'reached' | 'found'> & {
  version: number;
  night: Night | 'done';
};
/** Until version 2, Night 1 had one letter more after the boat letter, and six pockets. */
function fromVersion1(s: Older): Older {
  if (s.version !== 1) return s;
  const later = s.night === 1 && s.letter >= 3;
  return {
    ...s,
    version: 2,
    letter: later && s.letter > 3 ? s.letter - 1 : s.letter,
    pieces: later && isTexts(s.pieces) ? s.pieces.slice(0, 4) : s.pieces,
  };
}
/** Until version 3 there were two nights, and `done` after them. */
function fromOlder(s: Older): Save {
  const from = fromVersion1(s);
  if (from.version !== 2) return from as Save;
  const night = from.night === 'done' ? 3 : from.night;
  return { ...from, version: 3, night, reached: night, found: [] };
}

const islandWords: readonly string[] =
  LETTERS.find((l) => l.id === 'island')?.text.match(/\p{L}+/gu) ?? [];

/** A save is believed only when every part of it makes sense. */
function check(saved: unknown): Save | null {
  if (typeof saved !== 'object' || !saved) return null;
  const s = fromOlder(saved as Older);
  const creature = checkSaved(s.creature);
  const sane =
    s.version === 3 &&
    Number.isFinite(s.seed) &&
    [1, 2, 3, 4].includes(s.night) &&
    [1, 2, 3, 4].includes(s.reached) &&
    s.night <= s.reached &&
    Number.isInteger(s.letter) &&
    s.letter >= 0 &&
    s.letter < LETTERS.length &&
    isTexts(s.pieces) &&
    isTexts(s.eaten) &&
    typeof s.bestLine === 'string' &&
    isTexts(s.found) &&
    s.found.every((word) => islandWords.includes(word)) &&
    CHANNELS.every((c) => typeof s.sound?.[c] === 'boolean') &&
    (s.calm === null || typeof s.calm === 'boolean') &&
    (creature !== null || (s.creature === null && s.reached === 1 && !isOut(s.letter)));
  return sane ? s : null;
}

/** What was kept, or a new game when there is nothing or it is damaged. */
export function load(storage: Storage | null): Save {
  try {
    return check(JSON.parse(storage?.getItem(KEY) ?? 'null')) ?? fresh();
  } catch {
    return fresh();
  }
}

/** False when the browser refuses to keep it. The game goes on without. */
export function store(storage: Storage | null, s: Save): boolean {
  if (!storage) return false;
  try {
    storage.setItem(KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}
