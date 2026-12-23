import type { Quirk } from '../rules/quirks';
import { wait } from '../ui/motion';
import type { Puppet } from './puppet';

/**
 * Two seconds in which a creature shows its quirk without a word of explanation.
 * `say` speaks one word it made up. Stops early when `stale` says so.
 */
export async function showHabit(
  quirk: Quirk,
  puppet: Puppet,
  say: (word?: string) => string,
  stale: () => boolean = () => false,
): Promise<void> {
  const [mx, my] = puppet.mouthAt();
  const look = (dx: number, dy: number) => puppet.lookAt(mx + dx, my + dy);
  const steps: Record<Quirk, [number, () => void][]> = {
    // Chews slowly and nods
    steady: [
      [350, () => puppet.chew(true)],
      [350, () => puppet.chew(false)],
      [350, () => puppet.chew(true)],
      [350, () => puppet.chew(false)],
      [600, () => puppet.bounce('swallow')],
    ],
    // Sees something, looks away, and is just as surprised the second time
    forgetful: [
      [250, () => look(-400, -80)],
      [500, () => puppet.setMood('startled')],
      [
        350,
        () => {
          puppet.setMood('awake');
          look(500, 60);
        },
      ],
      [250, () => look(-400, -80)],
      [650, () => puppet.setMood('startled')],
    ],
    // Cannot do the same thing twice
    risk: [
      [
        330,
        () => {
          look(-400, -300);
          puppet.bounce('wake');
        },
      ],
      [
        420,
        () => {
          puppet.setMood('proud');
          say();
        },
      ],
      [
        330,
        () => {
          puppet.setMood('confused');
          look(500, 200);
        },
      ],
      [
        420,
        () => {
          puppet.setMood('proud');
          puppet.bounce('wake');
        },
      ],
      [
        500,
        () => {
          puppet.setMood('startled');
          look(0, -500);
        },
      ],
    ],
    // One word, three times, the same way
    repeater: [],
  };
  if (quirk === 'repeater') {
    let word: string | undefined;
    for (let i = 0; i < 3; i++)
      steps.repeater.push([
        720,
        () => {
          word = say(word);
          puppet.bounce('gulp');
        },
      ]);
  }
  for (const [ms, act] of steps[quirk]) {
    if (stale()) return;
    act();
    await wait(ms);
  }
  if (!stale()) puppet.setMood('awake');
}
