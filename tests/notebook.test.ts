import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import night1 from '../content/night1.json';
import night2 from '../content/night2.json';
import notebook from '../content/notebook.json';
import { UNSEEN } from '../src/nlp/ngram';
import { pageOf } from '../src/ui/notebook';

const file = (night: 1 | 2) => `training/notebook_snippets/night${night}.py`;
const read = (path: string) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');

/** Runs it without any installed package, so it works on every computer that has Python. */
function run(path: string) {
  for (const python of ['python3', 'python']) {
    try {
      return execFileSync(python, ['-I', '-S', path], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).replaceAll('\r\n', '\n');
    } catch {
      // Windows has a "python3" that only opens a shop
    }
  }
  throw new Error(`Python could not run ${path}`);
}

for (const night of [1, 2] as const) {
  test(`night ${night}: the code really prints what the page shows`, () => {
    expect(run(file(night)).trimEnd()).toBe(notebook[`night${night}`].output.join('\n'));
  });

  test(`night ${night}: the page shows the file, short enough to read`, () => {
    expect(pageOf(night).code).toBe(read(file(night)).trimEnd());
    const lines = pageOf(night).code.split('\n');
    expect(lines.filter((l) => l.trim() && !l.startsWith('#')).length).toBeLessThanOrEqual(27);
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(64);
  });
}

test('the programs read the letters of the game', () => {
  const joined = (night: 1 | 2) => read(file(night)).replace(/["()\s,]+/g, ' ');
  const lighthouse = night1.letters.find((l) => l.id === 'lighthouse')?.text ?? 'missing';
  expect(joined(1)).toContain(lighthouse);
  const used = night2.diet.filter((letter) => joined(2).includes(letter.replace(/,/g, '')));
  expect(used.length).toBeGreaterThan(4);
});

test('the page names the tiny extra count that lets a rope snap', () => {
  expect(notebook.night2.plain.join(' ')).toContain(`(${UNSEEN})`);
});
