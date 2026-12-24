import { sound } from '../audio/sound';
import { isCalm } from './motion';
import type { Point } from './rope';
import { middle } from './tying';

/** From where a paper lies to its mouth, and how it looks in there. */
function way(paper: HTMLElement, mouth: Point) {
  const [x, y] = middle(paper);
  const [dx, dy] = [mouth[0] - x, mouth[1] - y];
  return { dx, dy, inside: { transform: `translate(${dx}px,${dy}px) rotate(-38deg) scale(.04)` } };
}

/** A paper goes into its mouth. Cancel the answer to have it lie there again. */
export async function swallow(paper: HTMLElement, mouth: Point): Promise<Animation> {
  const { dx, dy, inside } = way(paper, mouth);
  sound.swallow();
  const going = paper.animate(
    [
      { transform: 'none' },
      {
        transform: `translate(${dx * 0.35}px,${dy * 0.35 - 30}px) rotate(-14deg) scale(.55,.4)`,
        offset: 0.5,
      },
      inside,
    ],
    { duration: isCalm() ? 1 : 680, easing: 'ease-in', fill: 'forwards' },
  );
  await going.finished;
  sound.thud();
  return going;
}

/** A paper comes out of its mouth again. */
export async function spitOut(paper: HTMLElement, mouth: Point): Promise<void> {
  const { dx, dy, inside } = way(paper, mouth);
  await paper.animate(
    [
      inside,
      {
        transform: `translate(${dx * 0.4}px,${dy * 0.4 - 70}px) rotate(16deg) scale(.6)`,
        offset: 0.5,
      },
      { transform: 'none' },
    ],
    { duration: isCalm() ? 1 : 620, easing: 'ease-out' },
  ).finished;
  sound.thud();
}
