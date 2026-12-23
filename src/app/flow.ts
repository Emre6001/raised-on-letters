import creatureContent from '../../content/creature.json';
import notebook from '../../content/notebook.json';
import content from '../../content/opening.json';
import stampText from '../../content/stamp.json';
import { CHANNELS, sound } from '../audio/sound';
import { type Creature, revive, setQuirk, toSaved } from '../creature/creature';
import { openMaker } from '../creature/maker';
import { portrait } from '../creature/portrait';
import { createPuppet } from '../creature/puppet';
import { babble } from '../creature/speech';
import { INKS } from '../engraving/inks';
import type { FigureShape } from '../engraving/stage';
import { makeRng } from '../nlp/rng';
import { LETTERS } from '../rules/night1';
import { STEPS } from '../rules/night2';
import { resolveCard } from '../rules/quirks';
import { paintCounter } from '../scenes/counter';
import { openHarbour, type Sea } from '../scenes/harbour';
import { playIntro } from '../scenes/intro/play';
import { type Actor, runNight1 } from '../scenes/night1';
import { runNight2 } from '../scenes/night2';
import { pictureOf } from '../ui/mail';
import { isCalm, setCalm } from '../ui/motion';
import { openNotebook } from '../ui/notebook';
import { createRoom } from '../ui/room';
import { createSettings } from '../ui/settings';
import { choose, darken, showStart } from './opening';
import { fresh, load, type Save, store } from './save';
import { showStamp } from './stamp';

/** The whole game: where the player is, what happens next, and what is kept. */
/** The letter from the island, which nobody could read in Night 1. */
function oldLetter(): HTMLElement | null {
  const mail = LETTERS.find((l) => l.mail?.old)?.mail;
  if (!mail) return null;
  const picture = pictureOf(mail);
  picture.className = 'old-letter';
  return picture;
}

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
  const inkHere = () => INKS[save.night === 1 ? 'counter' : 'harbour'].creature;
  const puppetOf = (shape: FigureShape) =>
    createPuppet(room.stage, shape, {
      ink: inkHere(),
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
  async function meet(line: string, go: string, more?: string): Promise<'go' | 'more' | 'erased'> {
    if (!creature) return 'erased';
    const { puppet, voice } = actorOf(creature);
    await puppet.setPlace('floor');
    room.message('');
    const rng = makeRng(save.seed);
    room.onPoke(() => room.speak(babble(save.pieces, save.eaten, rng), voice, puppet));
    const look = (e: PointerEvent) => puppet.lookAt(e.clientX, e.clientY);
    addEventListener('pointermove', look);
    let answer: 'go' | 'more' | 'book' | 'stamp' | 'again';
    const done = save.night === 'done';
    for (;;) {
      answer = await choose(
        room,
        named(line),
        [
          ...(done ? ([['stamp', stampText.open]] as ['stamp', string][]) : []),
          ['go', go],
          ...(more ? ([['more', more]] as ['more', string][]) : []),
          // The page of a night is there once the night is over
          ...(more ? ([['book', notebook.labels.name]] as ['book', string][]) : []),
          ['again', 'Start again'],
        ],
        done ? oldLetter() : null,
      );
      if (answer === 'book') await openNotebook(root, done ? 2 : 1);
      if (answer === 'stamp') await showStamp(root, creature, save.bestLine);
      if (answer === 'book' || answer === 'stamp') continue;
      if (answer !== 'again') break;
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
    return answer === 'again' ? 'erased' : answer;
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

  async function night2(c: Creature, sea: Sea) {
    const actor = actorOf(c);
    const { bestLine } = await runNight2({
      room,
      actor,
      sea,
      seed: save.seed,
      step: save.letter,
      save: (letter) => {
        if (letter < STEPS.length) keep({ letter });
      },
      stamp: () => portrait(c.shape, inkHere()),
    });
    actor.puppet.destroy();
    keep({ night: 'done', letter: 0, bestLine });
    await showStamp(root, c, bestLine);
  }
  const again1 = 'Play Night 1 again';
  const replay = (night: 1 | 2) =>
    keep(
      night === 1
        ? { night, letter: 0, pieces: [], eaten: creature ? [creature.about] : [] }
        : { night, letter: 0 },
    );

  let returning = !!creature;
  let place = 'counter';
  let sea: Sea | null = null;
  for (;;) {
    const here = save.night === 1 ? 'counter' : 'harbour';
    if (here !== place) {
      sea?.destroy();
      sea = here === 'harbour' ? openHarbour(room) : null;
      if (!sea) room.goTo('counter', paintCounter());
      place = here;
    }
    sound.night(save.night === 1 ? 1 : 2);
    if (!creature) await begin();
    else if (save.night === 1) {
      if (returning && (await meet(content.waiting, 'Continue')) === 'erased') continue;
      returning = false;
      if (creature) await night1(creature);
    } else if (save.night === 2 && save.letter) {
      if (returning && (await meet(content.waiting, 'Continue')) === 'erased') continue;
      returning = false;
      if (creature && sea) await night2(creature, sea);
    } else {
      // Between nights its quirk can be changed
      const done = save.night === 'done';
      betweenNights = true;
      const line = done ? content.finished : content.between;
      const go = done ? 'Play Night 2 again' : 'Go to the harbour';
      const answer = await meet(line, go, again1);
      betweenNights = false;
      returning = false;
      if (answer === 'more') replay(1);
      else if (answer === 'go') {
        replay(2);
        if (creature && sea) await night2(creature, sea);
      }
    }
  }
}
