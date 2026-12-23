import type { FigureShape } from '../../engraving/stage';
import { paintMask } from '../paint-mask';

const SIZE = 480;

const leg = (g: CanvasRenderingContext2D, x: number, back: number) => {
  // A heron's knee bends backwards
  g.lineWidth = 11;
  g.stroke(new Path2D(`M${x} 268L${x + back} 352L${x - 4} 446`));
  g.lineWidth = 9;
  g.stroke(new Path2D(`M${x - 38} 448H${x + 14}`));
};

const draw = (open: boolean) =>
  paintMask(SIZE, (g) => {
    g.lineCap = g.lineJoin = 'round';
    leg(g, 212, 20);
    leg(g, 272, 20);
    // A tall bag, narrow at the neck
    g.fill(
      new Path2D(
        'M176 124C160 178 150 232 164 262C182 290 304 290 320 262C334 232 324 178 306 124Z',
      ),
    );
    // The strap it used to be carried by
    g.lineWidth = 9;
    g.stroke(new Path2D('M312 146C372 150 378 214 326 236'));
    // The flap is its mouth
    g.save();
    g.translate(306, 122);
    g.rotate(open ? 0.52 : 0);
    g.fill(new Path2D('M6 6C-10-36-92-48-140-14C-154-2-150 12-140 14L0 14Z'));
    g.restore();
  });

/** A tall mailbag on heron legs, with one eye. */
export const tib = (): FigureShape => ({
  masks: [draw(false), draw(true)],
  size: SIZE,
  eye: [214, 186],
  eyeSize: 19,
  mouth: [178, 110],
  feet: 452,
});
