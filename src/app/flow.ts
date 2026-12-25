import creatureContent from '../../content/creature.json';
import tonight from '../../content/night3.json';
import notebook from '../../content/notebook.json';
import content from '../../content/opening.json';
import stampText from '../../content/stamp.json';
import { CHANNELS, sound } from '../audio/sound';
import { type Creature, revive, setQuirk, toSaved } from '../creature/creature';
import { openMaker } from '../creature/maker';
import { portrait } from '../creature/portrait';
import { createPuppet } from '../creature/puppet';
import { babble } from '../creature/speech';
import { INKS, type Place } from '../engraving/inks';
import type { FigureShape } from '../engraving/stage';
import { makeRng } from '../nlp/rng';
import { betweenLine, nightLine } from '../rules/desk';
import type { Mail } from '../rules/mail';
import { LETTERS } from '../rules/night1';
import { resolveCard } from '../rules/quirks';
import { paintCounter } from '../scenes/counter';
import { openCustoms } from '../scenes/customs';
import { runDesk } from '../scenes/desk';
import { openHarbour, type Sea } from '../scenes/harbour';
import { playIntro } from '../scenes/intro/play';
import { openMarket } from '../scenes/market';
import { type Actor, runNight1 } from '../scenes/night1';
import { runNight2 } from '../scenes/night2';
import { runNight3 } from '../scenes/night3';
import { runNight4 } from '../scenes/night4';
import type { Still } from '../scenes/still';
import { fill } from '../ui/fill';
import { pictureOf } from '../ui/mail';
import { isCalm, setCalm } from '../ui/motion';
import { type BookNight, openNotebook } from '../ui/notebook';
import { createOldLetter } from '../ui/old-letter';
import { createRoom } from '../ui/room';
import { createSettings } from '../ui/settings';
import { loadMails } from './mails';
import { choose, darken, showStart } from './opening';
import { fresh, load, type Night, type Save, store } from './save';
import { showStamp } from './stamp';

/** Where a night is played. The desk is in the customs office too. */
const PLACES = ['counter', 'harbour', 'market', 'customs', 'customs'] as const;
const placeOf = (night: Night): Place => PLACES[night - 1] ?? 'customs';

/** The letter from the island, which nobody could read in Night 1. */
function oldLetter(): HTMLElement | null {
  const mail = LETTERS.find((l) => l.mail?.old)?.mail;
  if (!mail) return null;
  const picture = pictureOf(mail);
  picture.className = 'old-letter';
  return picture;
}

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
  const inkHere = () => INKS[placeOf(save.night)].creature;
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
  const named = (line: string) => fill(line, { name: creature?.name ?? '' });
  const eraseLine = () => named(creature ? content.erase : content.eraseBag);
  const erase = () => {
    const { sound, calm } = save;
    creature = null;
    keep({ ...fresh(), sound, calm });
    goal.refresh();
  };

  const goal = createOldLetter(room, () => ({ arrived: save.reached > 1, found: save.found }));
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

  /**
   * Its creature stands there, with a choice next to it. Without `go` there is no way on yet.
   * Between nights it can answer with a night to play again.
   */
  async function meet(
    line: string,
    go: string | undefined,
  ): Promise<'go' | 'leave' | 'erased' | Night> {
    if (!creature) return 'erased';
    const { puppet, voice } = actorOf(creature);
    await puppet.setPlace('floor');
    room.message('');
    const rng = makeRng(save.seed);
    room.onPoke(() => room.speak(babble(save.pieces, save.eaten, rng), voice, puppet));
    const look = (e: PointerEvent) => puppet.lookAt(e.clientX, e.clientY);
    addEventListener('pointermove', look);
    const over = ([1, 2, 3, 4] as const).filter((n) => n < save.reached);
    let answer: 'go' | 'leave' | 'erased' | Night | undefined;
    while (answer === undefined) {
      const pressed = await choose(
        room,
        named(line),
        [
          ...(go ? ([['go', go]] as ['go', string][]) : []),
          ...(save.bestLine ? ([['stamp', stampText.open]] as ['stamp', string][]) : []),
          // The page of a night is there once the night is over
          ...(betweenNights
            ? ([
                ['replay', content.replay],
                ['book', notebook.labels.name],
              ] as ['replay' | 'book', string][])
            : []),
          // Only an old night can be left, because the way goes on from the furthest one
          ...(!betweenNights && save.night < save.reached
            ? ([['leave', content.leave]] as ['leave', string][])
            : []),
          ['again', 'Start again'],
        ],
        save.reached > 2 ? oldLetter() : null,
      );
      if (pressed === 'go' || pressed === 'leave') answer = pressed;
      else if (pressed === 'book') await openNotebook(root, (save.night - 1) as BookNight);
      else if (pressed === 'stamp') await showStamp(root, creature, save.bestLine, save.desk);
      else if (pressed === 'replay') {
        const night = await choose<Night | 'back'>(room, content.which, [
          ...over.map((n) => [n, fill(content.night, { n })] as [Night, string]),
          ['back', content.back],
        ]);
        if (night !== 'back') answer = night;
      } else {
        const sure = await choose(room, eraseLine(), [
          ['no', 'Keep it'],
          ['yes', 'Erase it'],
        ]);
        if (sure === 'no') continue;
        erase();
        answer = 'erased';
      }
    }
    removeEventListener('pointermove', look);
    room.onPoke(() => {});
    puppet.destroy();
    return answer;
  }

  /** The night counts, and the way goes on from the furthest one. */
  function finish(night: 1 | 2 | 3 | 4, change: Partial<Save> = {}) {
    const reached = Math.max(save.reached, night + 1) as Night;
    keep({ ...change, night: reached, reached, letter: 0 });
    goal.refresh();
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
        oldLetter: () => goal.page(),
      },
      {
        onFirstBite: async () => dark?.light(),
        onEnd: () => finish(1),
      },
    );
    actor.puppet.destroy();
  }

  async function night2(c: Creature, sea: Sea) {
    const actor = actorOf(c);
    await runNight2({
      room,
      actor,
      sea,
      seed: save.seed,
      step: save.letter,
      save: (letter) => keep({ letter }),
      finish: (bestLine) => finish(2, { bestLine }),
      oldLetter: () => goal.page(),
      stamp: () => portrait(c.shape, inkHere()),
    });
    actor.puppet.destroy();
    await showStamp(root, c, save.bestLine, save.desk);
  }

  async function night3(c: Creature) {
    const actor = actorOf(c);
    await runNight3({
      room,
      actor,
      seed: save.seed,
      step: save.letter,
      save: (letter) => keep({ letter }),
      found: (island) => keep({ found: [...new Set([...save.found, island])] }),
      known: save.found.includes(tonight.first.island),
      oldLetter: goal,
      finish: () => finish(3),
    });
    actor.puppet.destroy();
  }

  /** Null when the emails did not arrive and the player goes back. */
  async function emails(): Promise<readonly Mail[] | null> {
    for (;;) {
      try {
        return await loadMails();
      } catch {
        const next = await choose(room, content.lost, [
          ['again', content.tryAgain],
          ['back', content.back],
        ]);
        if (next === 'back') return null;
      }
    }
  }

  async function night4(c: Creature, mails: readonly Mail[]) {
    const actor = actorOf(c);
    await runNight4({
      room,
      actor,
      seed: save.seed,
      mails,
      step: save.letter,
      save: (letter) => keep({ letter }),
      oldLetter: () => goal.page(),
      waiting: () => nightLine(save.desk),
      finish: () => finish(4),
    });
    actor.puppet.destroy();
  }

  async function desk(c: Creature, mails: readonly Mail[]) {
    const actor = actorOf(c);
    const rng = makeRng(save.seed);
    await runDesk({
      room,
      actor,
      mails,
      oldLetter: goal,
      babble: () => babble(save.pieces, save.eaten, rng),
      opened: () => save.desk,
      open: (item) => keep({ desk: [...new Set([...save.desk, item])] }),
      found(words) {
        const fresh = words.filter((w) => !save.found.includes(w));
        keep({ found: [...new Set([...save.found, ...words])] });
        goal.refresh();
        return fresh;
      },
    });
    actor.puppet.destroy();
  }

  let returning = !!creature;
  /** The player chose a night on the page between nights, so it begins at once. */
  let begun = false;
  /** The emails did not arrive, so the way leads over the page between nights. */
  let stuck = false;
  let place: Place = 'counter';
  let sea: Sea | null = null;
  let still: Still | null = null;
  for (;;) {
    const here = placeOf(save.night);
    if (here !== place) {
      sea?.destroy();
      still?.destroy();
      sea = here === 'harbour' ? openHarbour(room) : null;
      still = here === 'market' ? openMarket(room) : here === 'customs' ? openCustoms(room) : null;
      if (here === 'counter') room.goTo('counter', paintCounter());
      place = here;
    }
    sound.night(save.night);
    if (!creature) await begin();
    else if (!stuck && (begun || save.letter || save.night === 1 || save.night < save.reached)) {
      const answer = returning ? await meet(content.waiting, 'Continue') : 'go';
      returning = begun = false;
      if (answer === 'leave') keep({ night: save.reached, letter: 0 });
      if (answer !== 'go') continue;
      if (place === 'customs') {
        const mails = await emails();
        if (mails) await (save.night === 5 ? desk : night4)(creature, mails);
        else if (save.night < save.reached) keep({ night: save.reached, letter: 0 });
        else stuck = true;
      } else if (place === 'market') await night3(creature);
      else if (sea) await night2(creature, sea);
      else await night1(creature);
    } else {
      // Between nights its quirk can be changed
      betweenNights = true;
      const next = String(save.night) as keyof typeof content.go;
      const line = next === '5' ? betweenLine(save.desk) : content.between[next];
      const answer = await meet(line, content.go[next]);
      betweenNights = returning = stuck = false;
      begun = answer !== 'erased';
      if (answer === 1) keep({ night: 1, letter: 0, pieces: [], eaten: [creature.about] });
      else if (typeof answer === 'number') keep({ night: answer, letter: 0 });
    }
  }
}
