import creatureContent from '../../content/creature.json';
import content from '../../content/opening.json';
import { sound } from '../audio/sound';
import { type Creature, revive, setQuirk, toSaved } from '../creature/creature';
import { openMaker } from '../creature/maker';
import { createPuppet } from '../creature/puppet';
import { stranger } from '../creature/readymade/stranger';
import { babble } from '../creature/speech';
import { INKS } from '../engraving/inks';
import type { FigureShape } from '../engraving/stage';
import { makeRng } from '../nlp/rng';
import { resolveCard } from '../rules/quirks';
import { paintCounter } from '../scenes/counter';
import { type Actor, runNight1 } from '../scenes/night1';
import { isCalm, setCalm } from '../ui/motion';
import { createRoom } from '../ui/room';
import { createSettings } from '../ui/settings';
import { choose, darken } from './opening';
import { fresh, load, type Save, store } from './save';

/** The whole game: where the player is, what happens next, and what is kept. */
export async function play(root: HTMLElement, storage: Storage | null): Promise<never> {
  let save = load(storage);
  let kept = true;
  const keep = (change: Partial<Save>) => {
    save = { ...save, ...change };
    kept = store(storage, save);
  };
  keep({});
  sound.mute(save.muted);
  setCalm(save.calm);

  const room = await createRoom(root, paintCounter());
  let creature = revive(save.creature);
  let betweenNights = false;
  const puppetOf = (shape: FigureShape) =>
    createPuppet(room.stage, shape, {
      ink: INKS.counter.creature,
      corner: room.corner,
      calm: isCalm,
    });
  const actorOf = (c: Creature): Actor => ({
    puppet: puppetOf(c.shape),
    voice: c.voice,
    quirk: c.quirk,
    about: c.about,
  });
  const nobody = (): Actor => ({
    puppet: puppetOf(stranger()),
    voice: creatureContent.voices.steady,
    quirk: 'steady',
    about: '',
  });
  const named = (line: string) => line.replace('{name}', creature?.name ?? '');
  const eraseLine = () => named(creature ? content.erase : content.eraseBag);
  const erase = () => {
    const { muted, calm } = save;
    creature = null;
    keep({ ...fresh(), muted, calm });
  };

  createSettings(
    room,
    () => ({
      muted: save.muted,
      calm: isCalm(),
      card: betweenNights && creature ? creature.card : null,
      hasCreature: !!creature,
      kept,
      eraseLine: eraseLine(),
    }),
    {
      mute(muted) {
        sound.mute(muted);
        keep({ muted });
      },
      calm(calm) {
        setCalm(calm);
        keep({ calm });
      },
      card(card) {
        if (!creature) return;
        creature = setQuirk(creature, card, resolveCard(card, makeRng(Date.now())));
        keep({ creature: toSaved(creature) });
      },
      erase() {
        erase();
        // Whatever was playing belongs to the old game
        location.reload();
      },
    },
  );

  /** Its creature stands there, with a choice next to it. */
  async function meet(line: string, go: string): Promise<'go' | 'erased'> {
    const { puppet } = creature ? actorOf(creature) : nobody();
    await puppet.setPlace(creature ? 'floor' : 'bag');
    room.message('');
    const rng = makeRng(save.seed);
    room.onPoke(() => {
      if (creature) room.speak(babble(save.pieces, save.eaten, rng), creature.voice, puppet);
    });
    const look = (e: PointerEvent) => puppet.lookAt(e.clientX, e.clientY);
    addEventListener('pointermove', look);
    let answer: 'go' | 'again';
    for (;;) {
      answer = await choose(room, named(line), [
        ['go', go],
        ['again', 'Start again'],
      ]);
      if (answer === 'go') break;
      const sure = await choose(room, eraseLine(), [
        ['no', 'Keep it'],
        ['yes', 'Erase it'],
      ]);
      if (sure === 'no') continue;
      erase();
      break;
    }
    removeEventListener('pointermove', look);
    room.onPoke(() => {});
    puppet.destroy();
    return answer === 'go' ? 'go' : 'erased';
  }

  async function night1() {
    const { letter, pieces, eaten, seed } = save;
    const dark = letter ? null : darken(room);
    let actor = creature ? actorOf(creature) : nobody();
    await runNight1(
      {
        room,
        actor,
        seed,
        from: { letter, pieces, eaten },
        save: (progress) => keep(progress),
      },
      {
        onFirstBite: async () => dark?.light(),
        onFirstWords: async (say) => {
          if (creature) return actor;
          actor.puppet.destroy();
          creature = await openMaker(room, { rng: makeRng(seed), say });
          keep({ creature: toSaved(creature) });
          actor = actorOf(creature);
          return actor;
        },
        onEnd: () => keep({ night: 2, letter: 0 }),
      },
    );
    actor.puppet.destroy();
  }

  let returning = save.letter > 0;
  for (;;) {
    if (save.night === 1) {
      if (returning) await meet(creature ? content.waiting : content.waitingBag, 'Continue');
      returning = false;
      await night1();
    } else {
      betweenNights = true;
      const answer = await meet(content.between, 'Play Night 1 again');
      betweenNights = false;
      if (answer === 'go') keep({ night: 1, letter: 0, pieces: [], eaten: [] });
    }
  }
}
