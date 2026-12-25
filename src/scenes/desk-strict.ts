import content from '../../content/desk.json';
import { sound } from '../audio/sound';
import { strictness } from '../rules/desk';
import { createDial } from '../ui/dial';
import { button, make } from '../ui/element';
import { fill } from '../ui/fill';
import { wait } from '../ui/motion';
import type { DeskScene } from './desk';

const { limits, text, labels } = content.strict;

/** One dial for both mistakes: real emails that burn, and scams that get through. */
export async function howStrict(o: DeskScene): Promise<void> {
  const { room, scene, tell } = o;
  const at = strictness(o.mails);
  const counted = (notch: number) => {
    const burning = at(limits[notch] ?? 0);
    const { real, scams } = burning;
    const numbers = {
      burned: real.filter(Boolean).length,
      genuine: real.length,
      through: scams.filter((burns) => !burns).length,
      all: scams.length,
    };
    return { burning, numbers };
  };
  let now = counted(0);

  const row = o.step();
  const host = make('div', 'letters strict', room.desk);
  scene.foot.before(host);
  const side = (kind: string, many: number) => {
    const box = make('div', `side ${kind}`, host);
    const count = make('p', '', box);
    count.setAttribute('role', 'status');
    const heap = make('div', 'envelopes', box);
    heap.setAttribute('aria-hidden', 'true');
    return { count, envelopes: Array.from({ length: many }, () => make('i', '', heap)) };
  };
  const sides = { real: side('real', now.numbers.genuine), scams: side('scams', now.numbers.all) };

  function show() {
    let caught = 0;
    for (const kind of ['real', 'scams'] as const)
      for (const [i, envelope] of sides[kind].envelopes.entries()) {
        const burning = !!now.burning[kind][i];
        if (burning && !envelope.classList.contains('burning')) caught++;
        envelope.classList.toggle('burning', burning);
      }
    sides.real.count.textContent = fill(text.burned, now.numbers);
    sides.scams.count.textContent = fill(text.through, now.numbers);
    return caught;
  }
  async function crackle(times: number) {
    for (let i = 0; i < Math.min(times, 4); i++) {
      sound.ember();
      await wait(70);
    }
  }

  const dial = createDial({
    label: labels.dial,
    range: [0, limits.length - 1],
    step: 1,
    value: 0,
    say: (notch) => fill(labels.notch, { notch, last: limits.length - 1 }),
    change(notch) {
      sound.unlock();
      now = counted(notch);
      void crackle(show());
      keep.disabled = false;
    },
  });
  row.append(dial.element);
  let kept = () => {};
  const keep = button(row, labels.keep, () => kept(), 'main');
  keep.disabled = true;
  show();
  void tell(text.turn);
  scene.setBusy(false);
  await new Promise<void>((done) => {
    kept = done;
  });
  await o.end(fill(text.lost, now.numbers), text.decide);
}
