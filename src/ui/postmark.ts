import type { DeskItem } from '../rules/desk';

/** One drawing for each item of the desk, in a circle of 100 × 100. */
export const DRAWINGS: Record<DeskItem, string> = {
  // A word torn in two
  turkey:
    'M20 40H49L44 46L50 51L44 56L48 62H20ZM58 38H80V60H58L53 54L59 49L53 44ZM27 51H38M65 49H73',
  // A dial with a hand
  strict: 'M24 64A26 26 0 0 1 76 64ZM50 64L63 45M31 54L35 56M37 45L40 49M50 41V46M69 54L65 56',
  // A pen and its line
  own: 'M31 66L34 53L61 26L72 37L45 64ZM34 53L45 64M55 32L66 43M28 74H72',
};

const SVG = 'http://www.w3.org/2000/svg';

/** The round postmark of a desk item. */
export function postmark(item: DeskItem): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('class', 'postmark');
  svg.setAttribute('aria-hidden', 'true');
  for (const r of ['47', '40']) {
    const ring = document.createElementNS(SVG, 'circle');
    for (const at of ['cx', 'cy']) ring.setAttribute(at, '50');
    ring.setAttribute('r', r);
    svg.append(ring);
  }
  const drawing = document.createElementNS(SVG, 'path');
  drawing.setAttribute('d', DRAWINGS[item]);
  svg.append(drawing);
  return svg;
}
