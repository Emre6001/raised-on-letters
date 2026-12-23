import type { FigureShape } from '../../engraving/stage';
import { paintMask } from '../paint-mask';

const SIZE = 480;

const draw = (open: boolean) =>
  paintMask(SIZE, (g) => {
    // Only a lump under the canvas and one eye. What it is, the player decides later.
    g.fill(
      new Path2D(
        open
          ? 'M104 400C96 250 150 136 246 134C342 136 386 250 378 400Z'
          : 'M96 400C92 262 146 158 246 156C346 158 392 262 386 400Z',
      ),
    );
  });

/** Whatever is in the bag, before anyone has seen it. */
export const stranger = (): FigureShape => ({
  masks: [draw(false), draw(true)],
  size: SIZE,
  eye: [206, 216],
  eyeSize: 17,
  mouth: [176, 268],
  feet: 400,
});
