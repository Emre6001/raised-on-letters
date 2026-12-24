import { CHANNELS, type Switches } from '../audio/sound';
import { checkSaved, type SavedCreature } from '../creature/creature';
import { isOut, LETTERS } from '../rules/night1';

export type Save = {
  version: 2;
  seed: number;
  creature: SavedCreature | null;
  night: 1 | 2 | 'done';
  /** The letter of Night 1 that arrives next. */
  letter: number;
  pieces: string[];
  eaten: string[];
  bestLine: string;
  /** Which of the three sound switches are on. */
  sound: Switches;
  /** Less motion. Null follows the device. */
  calm: boolean | null;
};

const KEY = 'raised-on-letters';

export const fresh = (): Save => ({
  version: 2,
  seed: Date.now() % 2 ** 31,
  creature: null,
  night: 1,
  letter: 0,
  pieces: [],
  eaten: [],
  bestLine: '',
  sound: { voices: true, effects: true, music: true },
  calm: null,
});

const isTexts = (list: unknown): list is string[] =>
  Array.isArray(list) && list.every((t) => typeof t === 'string');

/** Until version 2, Night 1 had one letter more after the boat letter, and six pockets. */
function fromVersion1(s: Omit<Save, 'version'> & { version: number }): Save {
  if (s.version !== 1) return s as Save;
  const later = s.night === 1 && s.letter >= 3;
  return {
    ...s,
    version: 2,
    letter: later && s.letter > 3 ? s.letter - 1 : s.letter,
    pieces: later && isTexts(s.pieces) ? s.pieces.slice(0, 4) : s.pieces,
  };
}

/** A save is believed only when every part of it makes sense. */
function check(saved: unknown): Save | null {
  if (typeof saved !== 'object' || !saved) return null;
  // Older saves had one switch for all sound
  const { muted, ...rest } = saved as Save & { muted?: boolean };
  const s = fromVersion1(rest);
  if (typeof muted === 'boolean') s.sound ??= { voices: !muted, effects: !muted, music: !muted };
  const creature = checkSaved(s.creature);
  const sane =
    s.version === 2 &&
    Number.isFinite(s.seed) &&
    [1, 2, 'done'].includes(s.night) &&
    Number.isInteger(s.letter) &&
    s.letter >= 0 &&
    s.letter < LETTERS.length &&
    isTexts(s.pieces) &&
    isTexts(s.eaten) &&
    typeof s.bestLine === 'string' &&
    CHANNELS.every((c) => typeof s.sound?.[c] === 'boolean') &&
    (s.calm === null || typeof s.calm === 'boolean') &&
    (creature !== null || (s.creature === null && s.night === 1 && !isOut(s.letter)));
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
