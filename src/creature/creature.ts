import content from '../../content/creature.json';
import type { Voice } from '../audio/sound';
import type { FigureShape } from '../engraving/stage';
import { CARDS, QUIRKS, type Quirk, type QuirkCard } from '../rules/quirks';
import { buildShape, mouthFor, type Stroke } from './body';
import { READYMADE, type ReadymadeId } from './readymade';

export type Creature = {
  name: string;
  /** What the player wrote about it: its first meal. */
  about: string;
  card: QuirkCard;
  /** What the card turned out to be. With "surprise" the player is never told. */
  quirk: Quirk;
  voice: Voice;
  shape: FigureShape;
  strokes: Stroke[] | null;
  readymade: ReadymadeId | null;
};

/** A creature without its picture, which is drawn again from the strokes. */
export type SavedCreature = Pick<Creature, 'name' | 'about' | 'card' | 'quirk'> &
  ({ readymade: ReadymadeId } | { strokes: Stroke[]; eye: [number, number] });

const voiceOf = (quirk: Quirk): Voice => content.voices[quirk];

export function withEye(shape: FigureShape, eye: [number, number]): FigureShape {
  return { ...shape, eye, mouth: mouthFor(shape.masks[0] as Uint8Array, shape.size, eye) };
}

export function drawn(o: {
  name: string;
  about: string;
  strokes: Stroke[];
  eye: [number, number];
  card: QuirkCard;
  quirk: Quirk;
}): Creature {
  const { eye, ...rest } = o;
  return {
    ...rest,
    voice: voiceOf(o.quirk),
    shape: withEye(buildShape(o.strokes), eye),
    readymade: null,
  };
}

export function readymade(id: ReadymadeId, name: string, about: string): Creature {
  const quirk = content.readymade[id].quirk as Quirk;
  return {
    name,
    about,
    card: quirk,
    quirk,
    voice: voiceOf(quirk),
    shape: READYMADE[id](),
    strokes: null,
    readymade: id,
  };
}

export function toSaved(c: Creature): SavedCreature {
  const { name, about, card, quirk } = c;
  return c.readymade
    ? { name, about, card, quirk, readymade: c.readymade }
    : { name, about, card, quirk, strokes: c.strokes ?? [], eye: c.shape.eye };
}

const isPoint = (p: unknown): p is [number, number] =>
  Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);

/** Null when anything is missing or wrong, so a damaged save never makes a broken creature. */
export function revive(saved: unknown): Creature | null {
  if (typeof saved !== 'object' || !saved) return null;
  const s = saved as Record<string, unknown>;
  if (typeof s.name !== 'string' || typeof s.about !== 'string') return null;
  if (!CARDS.includes(s.card as QuirkCard) || !QUIRKS.includes(s.quirk as Quirk)) return null;
  if (s.readymade !== undefined)
    return Object.hasOwn(READYMADE, String(s.readymade))
      ? readymade(s.readymade as ReadymadeId, s.name, s.about)
      : null;
  const { strokes, eye } = s;
  if (!Array.isArray(strokes) || !isPoint(eye)) return null;
  if (!strokes.length || !strokes.every((l) => Array.isArray(l) && l.length && l.every(isPoint)))
    return null;
  return drawn({
    name: s.name,
    about: s.about,
    strokes,
    eye,
    card: s.card as QuirkCard,
    quirk: s.quirk as Quirk,
  });
}
