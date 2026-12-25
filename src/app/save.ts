import { CHANNELS, type Switches } from '../audio/sound';
import { checkSaved, type SavedCreature } from '../creature/creature';
import { DESK_ITEMS, type DeskItem } from '../rules/desk';
import { isOut, LETTERS } from '../rules/night1';

/** 5 is the customs desk, after all nights. */
export type Night = 1 | 2 | 3 | 4 | 5;
const NIGHTS: readonly number[] = [1, 2, 3, 4, 5];
export type Save = {
  version: 4;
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
  /** What the player has finished at the customs desk. */
  desk: DeskItem[];
  /** Which of the three sound switches are on. */
  sound: Switches;
  /** Less motion. Null follows the device. */
  calm: boolean | null;
};

const KEY = 'raised-on-letters';

export const fresh = (): Save => ({
  version: 4,
  seed: Date.now() % 2 ** 31,
  creature: null,
  night: 1,
  reached: 1,
  letter: 0,
  pieces: [],
  eaten: [],
  bestLine: '',
  found: [],
  desk: [],
  sound: { voices: true, effects: true, music: true },
  calm: null,
});

const isTexts = (list: unknown): list is string[] =>
  Array.isArray(list) && list.every((t) => typeof t === 'string');

type Older = Omit<Save, 'version' | 'night' | 'reached' | 'found' | 'desk'> & {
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
function fromVersion2(s: Older): Older {
  if (s.version !== 2) return s;
  const night = s.night === 'done' ? 3 : s.night;
  return { ...s, version: 3, night, reached: night, found: [] } as Older;
}
/** Until version 4 there was no customs desk. */
function fromOlder(s: Older): Save {
  const from = fromVersion2(fromVersion1(s));
  return (from.version === 3 ? { ...from, version: 4, desk: [] } : from) as Save;
}

const islandWords: readonly string[] =
  LETTERS.find((l) => l.id === 'island')
    ?.text.toLowerCase()
    .match(/\p{L}+/gu) ?? [];

/** A save is believed only when every part of it makes sense. */
function check(saved: unknown): Save | null {
  if (typeof saved !== 'object' || !saved) return null;
  const s = fromOlder(saved as Older);
  const creature = checkSaved(s.creature);
  const sane =
    s.version === 4 &&
    Number.isFinite(s.seed) &&
    NIGHTS.includes(s.night) &&
    NIGHTS.includes(s.reached) &&
    s.night <= s.reached &&
    Number.isInteger(s.letter) &&
    s.letter >= 0 &&
    s.letter < LETTERS.length &&
    isTexts(s.pieces) &&
    isTexts(s.eaten) &&
    typeof s.bestLine === 'string' &&
    isTexts(s.found) &&
    s.found.every((word) => islandWords.includes(word)) &&
    isTexts(s.desk) &&
    s.desk.every((item, i) => DESK_ITEMS.includes(item) && s.desk.indexOf(item) === i) &&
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
