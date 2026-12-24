export type Place = 'counter' | 'harbour' | 'market' | 'customs';

export const PAPER = '#EEF3EC';

/** Each place has two inks. The creature, and anything you can act on, carries the second. */
export const INKS: Record<Place, { world: string; creature: string }> = {
  counter: { world: '#123A4A', creature: '#9E1C36' },
  harbour: { world: '#17395C', creature: '#B8440F' },
  market: { world: '#2F4A1E', creature: '#A81F58' },
  customs: { world: '#2B2B52', creature: '#B3361A' },
};

export function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
