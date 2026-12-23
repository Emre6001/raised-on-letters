import '../ui/ui.css';
import { createPuppet } from '../creature/puppet';
import { pell } from '../creature/readymade/pell';
import { INKS } from '../engraving/inks';
import { paintCounter } from '../scenes/counter';
import { runNight1 } from '../scenes/night1';
import { isCalm } from '../ui/motion';
import { createRoom } from '../ui/room';

const root = document.getElementById('game') as HTMLElement;
const room = await createRoom(root, paintCounter());
const puppet = createPuppet(room.stage, pell(), {
  ink: INKS.counter.creature,
  corner: room.corner,
  calm: isCalm(),
});

for (let round = 0; ; round++)
  await runNight1(
    {
      room,
      puppet,
      voice: { pitch: 132, speed: 1 },
      seed: Date.now() + round,
      save: () => {},
    },
    { onFirstWords: async () => {} },
  );
