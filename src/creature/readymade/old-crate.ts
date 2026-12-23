import type { FigureShape } from '../../engraving/stage';
import { paintMask } from '../paint-mask';

const SIZE = 480;

const parcel = (
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tilt: number,
) => {
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.beginPath();
  g.roundRect(-w / 2, -h / 2, w, h, 7);
  g.fill();
  g.restore();
};

const draw = (open: boolean) =>
  paintMask(SIZE, (g) => {
    g.lineCap = g.lineJoin = 'round';
    // Its shell: parcels, stacked by someone in a hurry
    parcel(g, 262, 330, 300, 66, 0);
    parcel(g, 250, 266, 222, 56, -0.035);
    parcel(g, 282, 213, 150, 46, 0.05);
    parcel(g, 262, 173, 74, 32, -0.09);
    // A knot of string on top
    g.lineWidth = 8;
    g.stroke(new Path2D('M262 156C240 132 236 152 262 154C288 130 292 152 262 156'));
    for (const x of [150, 214, 312, 374]) parcel(g, x, 382, 38, 48, 0);
    g.lineWidth = 15;
    g.stroke(new Path2D('M410 344C434 346 440 358 446 370'));
    // The head comes out low, on a wrinkled neck
    g.lineWidth = 40;
    g.stroke(new Path2D('M124 340C104 336 94 326 84 316'));
    const y = 306;
    g.beginPath();
    g.ellipse(68, y, 44, 31, 0, 0, 7);
    g.fill();
    if (open) {
      g.globalCompositeOperation = 'destination-out';
      g.fill(new Path2D(`M18 ${y + 2}L58 ${y + 8}L22 ${y + 26}Z`));
    }
  });

/** A wide tortoise whose shell is a stack of parcels. */
export const oldCrate = (): FigureShape => ({
  masks: [draw(false), draw(true)],
  size: SIZE,
  eye: [72, 294],
  eyeSize: 10,
  mouth: [36, 316],
  feet: 406,
});
