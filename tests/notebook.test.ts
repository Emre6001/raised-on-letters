import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import night1 from '../content/night1.json';
import night2 from '../content/night2.json';
import night3 from '../content/night3.json';
import notebook from '../content/notebook.json';
import { bag, SMOOTH, sort, train as trainSorter } from '../src/nlp/classifier';
import { alike, train } from '../src/nlp/neighbours';
import { UNSEEN } from '../src/nlp/ngram';
import { pageOf } from '../src/ui/notebook';
import { mails } from './helpers/mails';

const file = (night: 1 | 2 | 3 | 4) => `training/notebook_snippets/night${night}.py`;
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

for (const night of [1, 2, 3, 4] as const) {
  test(`night ${night}: the code really prints what the page shows`, () => {
    expect(run(file(night)).trimEnd()).toBe(notebook[`night${night}`].output.join('\n'));
  });

  test(`night ${night}: the page shows the file, short enough to read`, () => {
    expect(pageOf(night).code).toBe(read(file(night)).trimEnd());
    const lines = pageOf(night).code.split('\n');
    expect(lines.filter((l) => l.trim() && !l.startsWith('#')).length).toBeLessThanOrEqual(28);
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(64);
  });
}

test('the programs read the letters of the game', () => {
  const joined = (night: 1 | 2) => read(file(night)).replace(/["()\s,]+/g, ' ');
  const practice = night1.letters.find((l) => l.id === 'boat')?.text ?? 'missing';
  expect(joined(1)).toContain(practice);
  const used = night2.diet.filter((letter) => joined(2).includes(letter.replace(/,/g, '')));
  expect(used.length).toBeGreaterThan(4);
  const market = [...night3.diet, ...night3.clues].join(' ').split(/(?<=\.) /);
  expect(market.filter((line) => read(file(3)).includes(line)).length).toBeGreaterThan(4);
});

test('the page names the tiny extra count that lets a rope snap', () => {
  expect(notebook.night2.plain.join(' ')).toContain(`(${UNSEEN})`);
});

test('the program of night 3 counts like the game does', () => {
  const letters = read(file(3)).split('"""')[1]?.trim().split('\n') ?? [];
  const m = train(letters);
  for (const line of notebook.night3.output) {
    const [word = '', other = '', score = ''] = line.replace(',', '').split(' ');
    expect(alike(m, word, other).toFixed(2), line).toBe(score);
  }
});

const ORDER = ['danger', 'junk', 'deliver'];
/** Six emails and their rewrites, two emails for each tray. */
const small = () =>
  (read(file(4)).split('"""')[1]?.trim().split('\n') ?? []).map((row) => row.split(' / '));

test('the program of night 4 uses emails of the game, each with its rewrite', () => {
  expect(small()).toHaveLength(6);
  for (const [i, row] of small().entries()) {
    const tray = ORDER[Math.floor(i / 2)];
    const both = mails.some((m) => {
      const texts = [m, ...m.again].map((t) => `${t.subject}\n${t.text}`);
      const [a = -1, b = -1] = row.map((line) => texts.findIndex((t) => t.includes(line)));
      return m.tray === tray && a >= 0 && b >= 0 && a !== b;
    });
    expect(both, row.join(' / ')).toBe(true);
  }
});

test('the program of night 4 learns and sorts like the game does', () => {
  const texts = small().flatMap((row, i) =>
    row.map((line) => ({ mail: i, tray: ORDER[Math.floor(i / 2)] ?? '', words: bag(line) })),
  );
  const [first = '', ...exams] = notebook.night4.output;
  const m = trainSorter(texts);
  const said = read(file(4)).match(/print\(\*sort\("([^"]+)"/)?.[1] ?? 'missing';
  const { tray, scores } = sort(m, bag(said));
  const inOrder = ORDER.map((t) => Number((scores[m.trays.indexOf(t)] ?? 0).toFixed(2)));
  expect(first).toBe(`${tray} [${inOrder.join(', ')}]`);
  const right = (tied: boolean) =>
    texts.filter((t) => {
      const practice = texts.filter((o) => (tied ? o.mail !== t.mail : o !== t));
      return sort(trainSorter(practice), t.words).tray === t.tray;
    }).length;
  expect(exams).toEqual([`with twins ${right(false)} of 12`, `without twins ${right(true)} of 12`]);
});

test('the page of night 4 names the numbers of the game', () => {
  const plain = notebook.night4.plain.join(' ');
  expect(plain).toContain(`adds ${SMOOTH} to every count`);
  expect(notebook.night4.formula).toContain(`+ ${SMOOTH}`);
  expect(plain).toContain(`${mails.length} real emails with two AI rewrites each`);
  expect(mails.every((m) => m.again.length === 2)).toBe(true);
});
