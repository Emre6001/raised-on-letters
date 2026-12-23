import type { FigureShape } from '../../engraving/stage';
import { paintMask } from '../paint-mask';

const BODY =
  'M80 175C70 95 150 60 225 72C300 82 332 125 332 180C348 192 364 180 370 154C384 190 362 218 332 214L326 292L292 292L287 224C252 234 214 234 184 225L179 292L145 292L139 215';
const SNOUT_DOWN =
  'C120 205 104 205 90 215C70 230 60 250 58 276C48 288 24 286 24 270C26 230 42 200 80 175Z';
const SNOUT_UP =
  'C118 212 100 206 86 194C66 182 44 178 26 190C12 190 8 172 18 164C40 148 62 158 80 175Z';
const SIZE = 480;

/** Points along the back, where the edge is bitten like a stamp. */
function backPoint(t: number): [number, number] {
  const u = 1 - t;
  const [a, b, c, d] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [84 * a + 205 * b + 325 * c + 334 * d, 140 * a + 30 * b + 78 * c + 175 * d];
}

const draw = (snout: string) =>
  paintMask(SIZE, (g) => {
    g.translate(50, 90);
    g.fill(new Path2D(BODY + snout));
    for (let i = 0; i <= 12; i++) {
      g.beginPath();
      g.arc(...backPoint(i / 12), 11, 0, 7);
      g.fill();
    }
  });

/** Low and heavy, with a long drooping snout that lifts when it eats. */
export const pell = (): FigureShape => ({
  masks: [draw(SNOUT_DOWN), draw(SNOUT_UP)],
  size: SIZE,
  eye: [164, 234],
  mouth: [70, 266],
  feet: 382,
});
