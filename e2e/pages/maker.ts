import { toSaved } from '../../src/creature/creature';
import { openMaker } from '../../src/creature/maker';
import { makeRng } from '../../src/nlp/rng';
import { paintCounter } from '../../src/scenes/counter';
import { createRoom } from '../../src/ui/room';
import '../../src/ui/ui.css';

const room = await createRoom(document.getElementById('game') as HTMLElement, paintCounter());
const creature = await openMaker(room, { rng: makeRng(5), say: () => 'boathouse' });
Object.assign(window, { made: toSaved(creature) });
