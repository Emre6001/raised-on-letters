import { cost, findAll } from '../../src/nlp/pieces';
import { LETTERS, type Mail } from '../../src/rules/night1';
import { createLetter, type LetterView } from '../../src/ui/letter';
import { openMail } from '../../src/ui/mail';
import '../../src/ui/ui.css';

/** ?letter=king&mail=1 shows one letter, with its envelope first if asked. */
const query = new URLSearchParams(location.search);
const letter = LETTERS.find((l) => l.id === (query.get('letter') ?? 'king'));
if (!letter) throw new Error('No such letter');
const game = document.getElementById('game') as HTMLElement;
game.className = 'game';
const desk = document.createElement('div');
desk.className = 'desk';
game.append(desk);

const bench = {
  tears: [] as string[],
  putBack: [] as string[],
  locked: 0,
  opened: 0,
  view: null as LetterView | null,
};
Object.assign(window, { bench });

if (query.has('mail')) {
  await openMail(desk, letter.mail as Mail);
  bench.opened = performance.now();
}
bench.view = createLetter(desk, {
  text: letter.text,
  mark: letter.locked ? 'Do not tear' : undefined,
  onTear: (piece) => bench.tears.push(piece),
  onLocked: () => bench.locked++,
  onPutBack: (piece) => bench.putBack.push(piece),
  preview: (piece) =>
    `${piece} ×${findAll(letter.text, piece).length}, saves ${cost(letter.text, []) - cost(letter.text, [piece])}`,
});
bench.view.setLocked(letter.locked);
bench.view.show(query.getAll('torn'));
