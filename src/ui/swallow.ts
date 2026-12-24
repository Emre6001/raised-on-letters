import { sound } from '../audio/sound';
import { isCalm } from './motion';
import type { Point } from './rope';
import { middle } from './tying';

/** Something of paper goes into its mouth. The answer spits it out again, to where it was. */
export async function swallow(paper: HTMLElement, mouth: Point): Promise<() => Promise<void>> {
  const calm = isCalm();
  const [x, y] = middle(paper);
  const [dx, dy] = [mouth[0] - x, mouth[1] - y];
  const inside = { transform: `translate(${dx}px,${dy}px) rotate(-38deg) scale(.04)` };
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
    { duration: calm ? 1 : 680, easing: 'ease-in', fill: 'forwards' },
  );
  await going.finished;
  sound.thud();
  return async () => {
    going.cancel();
    await paper.animate(
      [
        inside,
        {
          transform: `translate(${dx * 0.4}px,${dy * 0.4 - 70}px) rotate(16deg) scale(.6)`,
          offset: 0.5,
        },
        {},
      ],
      { duration: calm ? 1 : 620, easing: 'ease-out' },
    ).finished;
    sound.thud();
  };
}
