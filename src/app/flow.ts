import creatureContent from '../../content/creature.json';
import content from '../../content/opening.json';
import { CHANNELS, sound } from '../audio/sound';
import { type Creature, revive, setQuirk, toSaved } from '../creature/creature';
import { openMaker } from '../creature/maker';
import { createPuppet } from '../creature/puppet';
import { babble } from '../creature/speech';
import { INKS } from '../engraving/inks';
import type { FigureShape } from '../engraving/stage';
import { makeRng } from '../nlp/rng';
import { resolveCard } from '../rules/quirks';
import { paintCounter } from '../scenes/counter';
import { playIntro } from '../scenes/intro/play';
import { type Actor, runNight1 } from '../scenes/night1';
import { isCalm, setCalm } from '../ui/motion';
import { createRoom } from '../ui/room';
import { createSettings } from '../ui/settings';
import { choose, darken, showStart } from './opening';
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
  for (const c of CHANNELS) sound.turn(c, save.sound[c]);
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
  const named = (line: string) => line.replace('{name}', creature?.name ?? '');
  const eraseLine = () => named(creature ? content.erase : content.eraseBag);
  const erase = () => {
    const { sound, calm } = save;
    creature = null;
    keep({ ...fresh(), sound, calm });
  };

  createSettings(
    room,
    () => ({
      sound: save.sound,
      calm: isCalm(),
      card: betweenNights && creature ? creature.card : null,
      hasCreature: !!creature,
      kept,
      eraseLine: eraseLine(),
    }),
    {
      sound(channel, heard) {
        sound.turn(channel, heard);
        keep({ sound: { ...save.sound, [channel]: heard } });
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
    if (!creature) return 'erased';
    const { puppet, voice } = actorOf(creature);
    await puppet.setPlace('floor');
    room.message('');
    const rng = makeRng(save.seed);
    room.onPoke(() => room.speak(babble(save.pieces, save.eaten, rng), voice, puppet));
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

  /** The title, the story, and then the creature the player finds in the bag. */
  async function begin() {
    await playIntro(room, showStart);
    const rng = makeRng(save.seed);
    const { words } = creatureContent.maker;
    creature = await openMaker(room, { rng, say: () => babble(words, [], rng) });
    // What the player wrote is its first meal
    keep({ creature: toSaved(creature), eaten: [creature.about, ...save.eaten] });
  }

  async function night1(c: Creature) {
    const { letter, pieces, eaten, seed } = save;
    const dark = letter ? null : darken(room);
    const actor = actorOf(c);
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
        onEnd: () => keep({ night: 2, letter: 0 }),
      },
    );
    actor.puppet.destroy();
  }

  let returning = !!creature;
  for (;;) {
    sound.night(save.night === 1 ? 1 : 2);
    if (!creature) await begin();
    else if (save.night === 1) {
      if (returning && (await meet(content.waiting, 'Continue')) === 'erased') continue;
      returning = false;
      if (creature) await night1(creature);
    } else {
      betweenNights = true;
      const answer = await meet(content.between, 'Play Night 1 again');
      betweenNights = false;
      returning = false;
      if (answer === 'go')
        keep({ night: 1, letter: 0, pieces: [], eaten: creature ? [creature.about] : [] });
    }
  }
}
