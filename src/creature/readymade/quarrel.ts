import type { FigureShape } from '../../engraving/stage';
import { paintMask } from '../paint-mask';

const SIZE = 480;

/** A goose head at the end of a neck, looking left. `gape` opens its beak. */
const head = (g: CanvasRenderingContext2D, x: number, y: number, facing: 1 | -1, gape: number) => {
  g.save();
  g.translate(x, y);
  g.scale(facing, 1);
  g.beginPath();
  g.ellipse(0, 0, 33, 27, 0, 0, 7);
  g.fill();
  for (const side of [-1, 1]) {
    g.save();
    g.translate(-18, 2);
    g.rotate(side * gape);
    g.fill(new Path2D(side < 0 ? 'M4-17L-58-1L4 5Z' : 'M4-4L-54 1L4 16Z'));
    g.restore();
  }
  g.restore();
};

const draw = (open: boolean) =>
  paintMask(SIZE, (g) => {
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    g.ellipse(240, 320, 104, 80, 0, 0, 7);
    g.fill();
    // Two necks that lean away from each other
    g.lineWidth = 34;
    g.stroke(new Path2D('M206 276C196 226 226 196 186 152C174 138 160 130 148 122'));
    g.stroke(new Path2D('M276 276C290 236 262 200 302 148'));
    head(g, 144, 116, 1, open ? 0.3 : 0);
    head(g, 312, 132, -1, open ? 0 : 0.26);
    g.lineWidth = 15;
    g.stroke(new Path2D('M210 388V434M272 388V434'));
    g.lineWidth = 11;
    g.stroke(new Path2D('M186 438H218M264 438H296'));
  });

/** Two goose necks on one round body. The heads never agree: when one eats, the other shuts. */
export const quarrel = (): FigureShape => ({
  masks: [draw(false), draw(true)],
  size: SIZE,
  eye: [140, 110],
  otherEyes: [[316, 126]],
  eyeSize: 10,
  mouth: [88, 118],
  feet: 443,
});
