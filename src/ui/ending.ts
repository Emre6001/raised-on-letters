import notebook from '../../content/notebook.json';
import { bold } from './bold';
import { button, make } from './element';
import { type BookNight, openNotebook } from './notebook';
import type { Room } from './room';

/** The last page of a night, with the old letter so far and the notebook. Resolves when the player goes on. */
export function showEnding(
  room: Room,
  night: BookNight,
  lines: string[],
  go: string,
  oldLetter: HTMLElement,
): Promise<void> {
  const page = make('div', 'sheet ending unfold', room.desk);
  for (const line of lines) page.append(bold(line));
  page.append(oldLetter);
  const row = make('div', 'row', page);
  return new Promise((done) => {
    const on = button(
      row,
      go,
      () => {
        page.remove();
        done();
      },
      'main',
    );
    button(row, notebook.labels.name, () => void openNotebook(room.root, night));
    room.offerFocus(on);
  });
}
