import content from '../../content/old-letter.json';
import { sound } from '../audio/sound';
import { countOf, partsOf } from '../rules/old-letter';
import { button, make } from './element';
import { fill } from './fill';
import { isCalm, wait } from './motion';
import type { Room } from './room';

const { labels } = content;

/** A page to read. Resolves when it is closed. */
export function showPage(root: HTMLElement, name: string, line: string, ...papers: HTMLElement[]) {
  const dialog = make('dialog', 'old-page', root);
  dialog.setAttribute('aria-label', name);
  const first = make('p', 'line', dialog, line);
  // Reading begins at the top. With the focus on the button below, the browser would scroll there
  first.tabIndex = -1;
  first.autofocus = true;
  dialog.append(...papers);
  button(dialog, labels.close, () => dialog.close(), 'main');
  sound.paper();
  dialog.showModal();
  return new Promise<void>((done) => {
    dialog.addEventListener('close', () => {
      dialog.remove();
      done();
    });
  });
}

type Shown = { arrived: boolean; found: readonly string[] };

/**
 * The letter nobody can read, which is what the whole game is for: a small envelope in the top
 * row with the number of words found, and the letter itself.
 */
export function createOldLetter(room: Room, read: () => Shown) {
  const goal = button(room.top, '', () => void open(), 'goal');
  goal.insertAdjacentHTML(
    'beforeend',
    '<svg viewBox="0 0 30 21" aria-hidden="true"><path d="M1.5 1.5h27v18h-27zM1.5 1.5L15 12L28.5 1.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
  );
  const count = make('span', 'long', goal);
  const short = make('span', 'short', goal);

  function refresh() {
    const { arrived, found } = read();
    const numbers = countOf(found);
    goal.hidden = !arrived;
    count.textContent = fill(labels.count, numbers);
    short.textContent = fill(labels.short, numbers);
    goal.setAttribute('aria-label', count.textContent);
  }

  /** The letter, with what is found so far. */
  function page(found = read().found, wanted: readonly string[] = []): HTMLElement {
    const letter = document.createElement('p');
    letter.className = 'island';
    for (const part of partsOf(found)) {
      if (typeof part === 'string') letter.append(part);
      else if (part.meaning) {
        const word = make('span', 'meaning', letter);
        make('mark', 'found', word, part.meaning);
        if (part.open) make('span', 'open', word, `-${part.open}`);
      } else {
        const start = wanted.find((w) => part.island.toLowerCase().startsWith(w))?.length ?? 0;
        if (start) make('strong', 'wanted', letter, part.island.slice(0, start));
        letter.append(part.island.slice(start));
      }
    }
    return letter;
  }

  /** Opens the letter. A wanted word, or the beginning of one, is marked. Resolves when it is closed. */
  function open(o: { line?: string; wanted?: string } = {}): Promise<void> {
    const { found } = read();
    const line = o.line ?? (countOf(found).found ? labels.some : labels.closed);
    return showPage(room.root, labels.name, line, page(found, o.wanted ? [o.wanted] : []));
  }

  /** Words were just found: the letter opens and they turn over. Resolves when it is closed. */
  async function reveal(words: readonly string[], line: string): Promise<void> {
    const { found } = read();
    const before = page(
      found.filter((w) => !words.includes(w)),
      words,
    );
    const closed = showPage(room.root, labels.name, line, before);
    if (!isCalm()) await Promise.race([wait(900), closed]);
    const after = page(found);
    after.classList.add('turned');
    before.replaceWith(after);
    sound.bell();
    refresh();
    return closed;
  }

  refresh();
  return { refresh, page, open, reveal };
}

export type OldLetter = ReturnType<typeof createOldLetter>;
