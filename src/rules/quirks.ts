import content from '../../content/creature.json';
import { pick } from '../nlp/rng';

/** A quirk is a real model setting pushed off centre. */
export type Quirk = 'steady' | 'forgetful' | 'risk' | 'repeater';
export type QuirkCard = Quirk | 'none' | 'surprise';

export const QUIRKS: readonly Quirk[] = ['steady', 'forgetful', 'risk', 'repeater'];
export const CARDS: readonly QuirkCard[] = ['none', ...QUIRKS, 'surprise'];

export type Dials = {
  /** Fewest and most words it can look back. */
  memory: [number, number];
  daring: [number, number];
  daringStart: number;
};

/** How far the player can turn each dial for a creature with this quirk. */
export const dials = (quirk: Quirk): Dials => content.dials[quirk] as Dials;

/** `none` is balanced, which is what steady means. `surprise` is drawn once and kept secret. */
export function resolveCard(card: QuirkCard, rng: () => number): Quirk {
  if (card === 'none') return 'steady';
  return card === 'surprise' ? (pick(QUIRKS, rng) ?? 'steady') : card;
}
