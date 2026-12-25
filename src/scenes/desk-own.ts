import content from '../../content/desk.json';
import night4 from '../../content/night4.json';
import { sound } from '../audio/sound';
import { modelFile, readOwn } from '../rules/desk';
import type { Tray } from '../rules/mail';
import { bold } from '../ui/bold';
import { download } from '../ui/download';
import { button, make } from '../ui/element';
import { written } from '../ui/email';
import { fill } from '../ui/fill';
import { swallow } from '../ui/swallow';
import type { DeskScene } from './desk';

const { limit, text, labels } = content.own;
const { trays, it } = night4.labels;

/** The player's own message. It stays in this function: nothing sends it and nothing keeps it. */
export async function yourOwnMessage(o: DeskScene): Promise<void> {
  const { room, scene, tell } = o;
  const { puppet } = o.actor;
  const { isBusy, setBusy } = scene;

  function sheet() {
    const row = o.step();
    const host = make('div', 'letters own', room.desk);
    scene.foot.before(host);
    return { row, paper: make('div', 'sheet unfold', host) };
  }

  /** Resolves with a message in which it knows at least one word. */
  async function ask(before: string): Promise<string> {
    const { row, paper } = sheet();
    const label = make('label', 'typing', paper, labels.message);
    const field = make('textarea', '', label);
    field.value = before;
    field.rows = 7;
    field.spellcheck = false;
    make('p', 'pencil', paper, text.stays);
    void tell(text.paste);
    setBusy(false);
    room.offerFocus(field);
    const typed = await new Promise<string>((done) => {
      const press = () => {
        if (isBusy()) return;
        // Not slice on the text itself, which could cut an emoji in two
        const read = [...field.value].slice(0, limit).join('');
        if (readOwn(o.mails, read).tray) return done(field.value);
        sound.thud();
        puppet.setMood('confused');
        void tell(text.nothing);
      };
      button(row, labels.sort, press, 'main');
    });
    setBusy(true);
    puppet.setMood('awake');
    puppet.chew(true);
    await swallow(paper, puppet.mouthAt());
    puppet.chew(false);
    puppet.bounce('swallow');
    return typed;
  }

  /** Resolves when the player has another message. */
  async function answer(typed: string): Promise<void> {
    const letters = [...typed];
    const read = letters.slice(0, limit).join('');
    const { tray, reasons } = readOwn(o.mails, read);
    const name = trays[tray as Tray];
    const { paper } = sheet();
    make('strong', 'its', paper, fill(it, { tray: name }));
    const words = reasons.slice(0, 6).map((r) => r.word);
    const shown = written({ subject: '', text: read }, words);
    // A long one scrolls, also with the keys
    shown.tabIndex = 0;
    shown.setAttribute('role', 'region');
    shown.setAttribute('aria-label', labels.message);
    paper.append(shown, bold(text.learning));
    sound.mark();
    const decided = fill(night4.messages.decided, { tray: name });
    void (letters.length > limit
      ? tell(fill(text.limit, { limit: limit.toLocaleString('en') }), decided)
      : tell(decided));
    o.opened();
    button(paper, labels.download, () => {
      download(new Blob([modelFile(o.mails)], { type: 'application/json' }), 'mail-sorter.json');
    });
    setBusy(false);
    await scene.goOn(labels.another);
  }

  for (let typed = ''; ; ) {
    typed = await ask(typed);
    await answer(typed);
  }
}
