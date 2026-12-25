import content from '../../content/desk.json';
import night4 from '../../content/night4.json';
import { sound } from '../audio/sound';
import {
  differentWords,
  fits,
  readTurkish,
  rightTear,
  slipSays,
  turkishWords,
  untail,
} from '../rules/desk';
import type { Tray } from '../rules/mail';
import { ENDING_WORDS } from '../rules/old-letter';
import { button, make } from '../ui/element';
import { fill } from '../ui/fill';
import { createLetter } from '../ui/letter';
import { wait, wiggle } from '../ui/motion';
import { swallow } from '../ui/swallow';
import type { DeskScene } from './desk';

const { turkey } = content;
const { text, labels } = turkey;

/** One word in many forms: the endings come off, first in Turkish and then in the old letter. */
export async function mailFromTurkey(o: DeskScene): Promise<void> {
  const { room, scene, tell } = o;
  const { puppet } = o.actor;
  const { goOn, isBusy, setBusy, see } = scene;

  function put(kind: string): HTMLElement {
    const host = make('div', `letters ${kind}`, room.desk);
    scene.foot.before(host);
    return host;
  }
  /** A letter with its translation. Some of its words can be inked. */
  function card(host: HTMLElement, letter: { text: string; note: string }): HTMLElement {
    const paper = make('article', 'turkish', host);
    make('p', '', paper, letter.text).lang = 'tr';
    make('p', 'pencil', paper, letter.note);
    return paper;
  }
  function ink(paper: HTMLElement | undefined, words: readonly string[]) {
    const line = paper?.querySelector('p');
    if (!line) return;
    const parts = (line.textContent ?? '').split(/(\p{L}+)/u);
    line.replaceChildren();
    for (const part of parts)
      if (words.includes(part.toLocaleLowerCase('tr'))) make('mark', '', line, part);
      else line.append(part);
  }
  /** It reads the letters that are there and says where they go. */
  async function judge(knows: 'english' | 'turkish' | 'torn', papers: (HTMLElement | undefined)[]) {
    for (const [i, { tray }] of readTurkish(o.mails, knows).entries()) {
      const paper = papers[i];
      if (!paper) continue;
      see(paper);
      await wait(320);
      sound.mark();
      const its = paper.querySelector('.its') ?? make('span', 'its', paper);
      its.textContent = tray
        ? fill(night4.labels.it, { tray: night4.labels.trays[tray as Tray] })
        : labels.nothing;
    }
  }

  async function read() {
    const row = o.step();
    const host = put('post');
    const papers = turkey.new.map((letter) => card(host, letter));
    sound.paper();
    setBusy(true);
    await tell(text.arrive);
    await room.read();
    await judge('english', papers);
    ink(papers[1], ['on']);
    puppet.setMood('confused');
    setBusy(false);
    void tell(text.shrug, text.accident, text.feed);
    const n = turkey.deliver.length + turkey.junk.length;
    const pile = await new Promise<HTMLElement>((done) => {
      const b = button(row, fill(labels.pile, { n }), () => isBusy() || done(b), 'main pile-tr');
      room.offerFocus(b);
    });
    setBusy(true);
    puppet.setMood('awake');
    puppet.chew(true);
    await swallow(pile, puppet.mouthAt());
    puppet.chew(false);
    puppet.bounce('swallow');
    pile.remove();
    ink(papers[1], []);
    await judge('turkish', papers);
    ink(papers[2], ['hastaneden', 'pazarda']);
    setBusy(false);
    void tell(text.two, text.forms);
    await goOn(labels.look);
  }

  async function tear() {
    const row = o.step();
    button(row, labels.hint, () => void tell(text.hintTear));
    const host = put('forms');
    let left = turkey.forms.length;
    await new Promise<void>((done) => {
      for (const { word, note } of turkey.forms) {
        const view = createLetter(host, {
          text: word,
          preview: (piece) => `-${piece}`,
          onLocked() {},
          onPutBack() {},
          onTear(piece) {
            if (piece.length < 2) return;
            if (!rightTear(word, piece)) {
              sound.thud();
              wiggle(view.element);
              void tell(text.wrong);
              return;
            }
            sound.rip();
            view.show([piece]);
            view.setLocked(true);
            void tell(text.tear);
            if (!--left) done();
          },
        });
        view.element.lang = 'tr';
        make('p', 'pencil', view.element, note).lang = 'en';
      }
      void tell(text.tear);
      setBusy(false);
    });
    setBusy(true);
    await wait(700);
    await one(host, row);
  }

  /** Both words are the same now, and so are many others. */
  async function one(host: HTMLElement, row: HTMLElement) {
    row.lastElementChild?.remove();
    host.replaceChildren();
    const word = make('div', 'sheet unfold same', host);
    make('strong', '', word, turkey.root.word).lang = 'tr';
    make('p', 'pencil', word, turkey.root.note);
    const list = make('p', 'endings', host);
    list.lang = 'tr';
    const longer = turkishWords().filter((w) => untail(w) !== w);
    for (const [i, w] of longer.entries()) {
      const rest = untail(w);
      const ending = make('s', '', make('span', '', list, rest), w.slice(rest.length));
      ending.style.setProperty('--i', String(i));
      list.append(' ');
    }
    void tell(text.one);
    await wait(900);
    list.classList.add('off');
    sound.ticks();
    await room.read();
    const paper = turkey.new[2] && card(host, turkey.new[2]);
    await judge('torn', [undefined, undefined, paper]);
    puppet.bounce('swallow');
    setBusy(false);
    void tell(fill(text.fewer, { before: differentWords(false), after: differentWords(true) }));
    await goOn(labels.slips);
  }

  async function slips() {
    const row = o.step();
    button(row, labels.hint, () => void tell(text.hintEnding));
    const host = put('slips');
    const tried = turkey.slips.map(({ island, note }) => {
      const slip = make('article', 'slip', host);
      const line = make('p', 'strange', slip);
      for (const [i, part] of island.split(/(en)(?!\p{L})/u).entries())
        if (i % 2) make('span', 'tail', line, part);
        else line.append(part);
      make('p', 'pencil', slip, note);
      return make('p', 'says-so', slip);
    });
    const choices = make('div', 'en-words', host);
    sound.paper();
    await new Promise<void>((done) => {
      const words = turkey.tries.map((word) => {
        const b = button(choices, word, () => {
          if (isBusy()) return;
          for (const other of words) other.setAttribute('aria-pressed', String(other === b));
          for (const [i, line] of tried.entries()) {
            line.textContent = fill(labels.tried, { line: slipSays(i, word) });
            line.classList.toggle('fits', fits(word));
          }
          if (fits(word)) return done();
          sound.thud();
          void tell(text.clash);
        });
        return b;
      });
      void tell(text.slips, text.ending);
      setBusy(false);
    });
    setBusy(true);
    sound.pair();
    void tell(text.fits);
    const fresh = o.found(ENDING_WORDS);
    o.opened();
    await room.read();
    await o.oldLetter.reveal(fresh, text.reveal);
    await o.end();
  }

  await read();
  await tear();
  await slips();
}
