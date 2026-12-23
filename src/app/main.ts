import '../ui/ui.css';
import { openMaker } from '../creature/maker';
import { createPuppet } from '../creature/puppet';
import { stranger } from '../creature/readymade/stranger';
import { INKS } from '../engraving/inks';
import type { FigureShape } from '../engraving/stage';
import { makeRng } from '../nlp/rng';
import { paintCounter } from '../scenes/counter';
import { runNight1 } from '../scenes/night1';
import { isCalm } from '../ui/motion';
import { createRoom } from '../ui/room';

const root = document.getElementById('game') as HTMLElement;
const room = await createRoom(root, paintCounter());
const puppetOf = (shape: FigureShape) =>
  createPuppet(room.stage, shape, {
    ink: INKS.counter.creature,
    corner: room.corner,
    calm: isCalm(),
  });

for (let round = 0; ; round++) {
  const seed = Date.now() + round;
  const inBag = puppetOf(stranger());
  let current = inBag;
  await runNight1(
    {
      room,
      actor: { puppet: inBag, voice: { pitch: 132, speed: 1 }, quirk: 'steady', about: '' },
      seed,
      save: () => {},
    },
    {
      onFirstWords: async (say) => {
        inBag.destroy();
        const creature = await openMaker(room, { rng: makeRng(seed), say });
        current = puppetOf(creature.shape);
        const { voice, quirk, about } = creature;
        return { puppet: current, voice, quirk, about };
      },
    },
  );
  current.destroy();
}
