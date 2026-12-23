import { expect, test } from 'vitest';
import { INKS, PAPER, rgb } from '../../src/engraving/inks';

const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

test('reads a colour', () => expect(rgb('#9E1C36')).toEqual([158, 28, 54]));

test('every ink is readable on the paper', () => {
  for (const [place, { world, creature }] of Object.entries(INKS))
    for (const ink of [world, creature])
      expect(
        (luminance(PAPER) + 0.05) / (luminance(ink) + 0.05),
        `${place} ${ink}`,
      ).toBeGreaterThanOrEqual(4.5);
});
