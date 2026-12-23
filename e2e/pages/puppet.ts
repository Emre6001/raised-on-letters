import { sound } from '../../src/audio/sound';
import { createPuppet } from '../../src/creature/puppet';
import { pell } from '../../src/creature/readymade/pell';
import { INKS } from '../../src/engraving/inks';
import { createStage } from '../../src/engraving/stage';
import { paintBag, paintCounter } from '../../src/scenes/counter';

const host = document.getElementById('host') as HTMLElement;
host.append(paintCounter());
const stage = await createStage(host);
const corner = document.createElement('div');
corner.id = 'corner';
host.append(corner);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const puppet = createPuppet(stage, pell(), {
  ink: INKS.counter.creature,
  corner,
  calm: () => calm,
});
const bag = paintBag();
corner.append(bag);
Object.assign(window, { bench: { stage, puppet, sound, bag } });
