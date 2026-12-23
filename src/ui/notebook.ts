import text from '../../content/notebook.json';
import code1 from '../../training/notebook_snippets/night1.py?raw';
import code2 from '../../training/notebook_snippets/night2.py?raw';
import { sound } from '../audio/sound';
import { bold } from './bold';

export type Page = {
  term: string;
  plain: string[];
  formula: string;
  code: string;
  output: string[];
  tryNext: string;
  paper: { title: string; authors: string; year: number; url: string };
};
type Night = 1 | 2;

const labels = text.labels;
const pages: Record<Night, Page> = {
  1: { ...text.night1, code: code1 },
  2: { ...text.night2, code: code2 },
};

/** The code is the file itself, so the page can never show another version of it. */
export const pageOf = (night: Night): Page => ({
  ...pages[night],
  code: pages[night].code.replaceAll('\r\n', '\n').trimEnd(),
});

/**
 * The clerk's notebook: what a night was really about, for whoever wants to know. Shows the page
 * of `night`, with the nights before it one press away. Resolves when it is closed.
 */
export function openNotebook(root: HTMLElement, night: Night): Promise<void> {
  const dialog = document.createElement('dialog');
  dialog.className = 'notebook';
  dialog.setAttribute('aria-label', labels.name);

  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, host: HTMLElement, words = '') => {
    const element = document.createElement(tag);
    element.textContent = words;
    host.append(element);
    return element;
  };
  const button = (host: HTMLElement, label: string, press: () => void) => {
    const b = make('button', host, label);
    b.type = 'button';
    b.addEventListener('click', press);
    return b;
  };

  function show(shown: Night) {
    const page = pageOf(shown);
    dialog.replaceChildren();
    const head = make('div', dialog);
    head.className = 'head';
    if (night > 1)
      for (const n of [1, 2] as const) {
        const tab = button(head, labels.night.replace('{n}', String(n)), () => {
          sound.paper();
          show(n);
          dialog.querySelector<HTMLElement>('[aria-current]')?.focus();
        });
        if (n === shown) tab.setAttribute('aria-current', 'page');
      }
    const close = button(head, labels.close, () => dialog.close());
    close.className = 'main';

    const idea = make('div', dialog);
    idea.className = 'idea';
    make('h2', idea, page.term).className = 'term';
    for (const line of page.plain) idea.append(bold(line));
    const formula = make('p', idea);
    formula.className = 'formula';
    // ^{…} is written small and high
    for (const [i, part] of page.formula.split(/\^\{([^}]*)\}/).entries())
      make(i % 2 ? 'sup' : 'span', formula, part);
    make('h3', idea, labels.tryNext);
    make('p', idea, page.tryNext);
    make('h3', idea, labels.read);
    const paper = make('p', idea);
    const link = make('a', paper, page.paper.title);
    link.href = page.paper.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    paper.append(`, ${page.paper.authors}, ${page.paper.year}`);

    const work = make('div', dialog);
    work.className = 'work';
    const top = make('div', work);
    top.className = 'code-row';
    make('h3', top, labels.code);
    const copy = button(top, labels.copy, async () => {
      try {
        await navigator.clipboard.writeText(`${page.code}\n`);
        copy.textContent = labels.copied;
      } catch {
        // Not allowed here: mark the code, so that one key copies it
        getSelection()?.selectAllChildren(code);
      }
    });
    const code = make('pre', work, page.code);
    // Long lines scroll, also with the keyboard
    code.tabIndex = 0;
    make('h3', work, labels.output);
    const output = make('pre', work, page.output.join('\n'));
    output.className = 'output';
    output.tabIndex = 0;
    dialog.scrollTop = 0;
  }

  show(night);
  root.append(dialog);
  sound.paper();
  dialog.showModal();
  return new Promise((done) => {
    dialog.addEventListener('close', () => {
      dialog.remove();
      done();
    });
  });
}
