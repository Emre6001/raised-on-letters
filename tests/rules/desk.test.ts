import { expect, test } from 'vitest';
import content from '../../content/desk.json';
import data from '../../data/mails.json';
import { bag } from '../../src/nlp/classifier';
import {
  betweenLine,
  DESK_ITEMS,
  differentWords,
  fits,
  modelFile,
  nightLine,
  readOwn,
  readTurkish,
  rightTear,
  slipSays,
  strictness,
  turkishWords,
  untail,
} from '../../src/rules/desk';
import { bagOf, type Mail, split } from '../../src/rules/mail';

const mails = data.mails as Mail[];

test('the page between nights names exactly what is still waiting', () => {
  expect(betweenLine([])).toBe(
    'Night 4 is over. Still waiting at the customs desk: “Mail from Turkey”, “How strict should it be?” and “Your own message”.',
  );
  expect(betweenLine(['strict', 'turkey'])).toBe(
    'Night 4 is over. Still waiting at the customs desk: “Your own message”.',
  );
  expect(betweenLine(DESK_ITEMS)).toBe(
    'Night 4 is over, and you have seen the whole customs desk.',
  );
});

test('the last page of Night 4 names them too, and says nothing when all are open', () => {
  expect(nightLine(['own'])).toBe(
    'Night 4 is done. Still waiting at the customs desk: **Mail from Turkey** and **How strict should it be?**.',
  );
  expect(nightLine(DESK_ITEMS)).toBe('');
});

const trays = (knows: 'english' | 'turkish' | 'torn') =>
  readTurkish(mails, knows).map((s) => s.tray);

test('with English only it knows nothing in the Turkish letters but "on"', () => {
  const [sale, meeting, market] = readTurkish(mails, 'english');
  expect(sale?.tray).toBeNull();
  expect(meeting?.reasons.map((r) => r.word)).toEqual(['on']);
  expect(market?.tray).toBeNull();
});

test('after the Turkish letters one letter is left', () => {
  expect(trays('turkish')).toEqual(['junk', 'deliver', null]);
});

test('without the endings it can sort all three', () => {
  expect(trays('torn')).toEqual(content.turkey.new.map((letter) => letter.tray));
  expect(trays('torn')).toEqual(['junk', 'deliver', 'deliver']);
});

test('there are fewer different words without the endings', () => {
  expect(differentWords(true)).toBeLessThan(differentWords(false));
});

test('hastanede and hastaneden become one word, and only by the whole ending', () => {
  expect(untail('hastanede')).toBe('hastane');
  expect(untail('hastaneden')).toBe('hastane');
  expect(rightTear('hastanede', 'de')).toBe(true);
  expect(rightTear('hastaneden', 'den')).toBe(true);
  for (const piece of ['ede', 'en', 'n', 'de', 'hastane', ''])
    expect(rightTear('hastaneden', piece), piece).toBe(false);
});

test('a word that would lose too much keeps its ending', () => {
  for (const word of ['den', 'ten', 'de', 'onda', 'sana', '']) {
    const rest = untail(word);
    expect(rest === word || /^(?=.*[aeıioöuü]).{2,}$/.test(rest), word).toBe(true);
  }
  expect(untail('den')).toBe('den');
});

/** The author checks this list: every word in the letters that loses an ending. */
const CHANGED = {
  elmalar: 'elma',
  ayakkabılar: 'ayakkabı',
  telefonlar: 'telefon',
  çiçekler: 'çiçek',
  evde: 'ev',
  evden: 'ev',
  öğleden: 'öğle',
  onda: 'on',
  okulda: 'okul',
  toplantıdan: 'toplantı',
  sınıfta: 'sınıf',
  kütüphanede: 'kütüphane',
  komşudan: 'komşu',
  okuldan: 'okul',
  dokuzda: 'dokuz',
  garda: 'gar',
  gardan: 'gar',
  depodan: 'depo',
  kapınızda: 'kapı',
  hastanede: 'hastane',
  pazardan: 'pazar',
  mutfakta: 'mutfak',
  masada: 'masa',
  mağazamızda: 'mağaza',
  mağazadan: 'mağaza',
  kenarında: 'kenar',
  montlarda: 'mont',
  bizden: 'biz',
  mağazada: 'mağaza',
  alışverişte: 'alışveriş',
  yüzde: 'yüz',
  marketten: 'market',
  telefonlarda: 'telefon',
  hastaneden: 'hastane',
  pazarda: 'pazar',
};

test('every ending it tears off is a real one', () => {
  const changed = turkishWords().filter((word) => untail(word) !== word);
  expect(Object.fromEntries(changed.map((word) => [word, untail(word)]))).toEqual(CHANGED);
});

test('it knows other forms of the words in the last letter, as the page says', () => {
  const { deliver, junk } = content.turkey;
  const known = new Set([...deliver, ...junk].flatMap((text) => [...bag(text)]));
  const last = bag(content.turkey.new[2]?.text ?? '');
  for (const word of ['hastanede', 'pazardan']) expect(known.has(word)).toBe(true);
  for (const word of ['hastaneden', 'pazarda'])
    expect([known.has(word), last.has(word)]).toEqual([false, true]);
});

test('only "the" fits both slips', () => {
  expect(slipSays(0, 'the')).toBe('The sister washes the lamp.');
  expect(slipSays(1, 'from')).toBe('From night washes from window.');
  expect(content.turkey.tries.filter(fits)).toEqual(['the']);
});

const at = strictness(mails);
const mistakes = (limit: number) => {
  const { real, scams } = at(limit);
  return [real.filter(Boolean).length, scams.filter((burning) => !burning).length] as const;
};

test('the dial shows the emails of the exam without twins', () => {
  const { exam } = split(mails, true);
  const { real, scams } = at(0);
  expect(scams).toHaveLength(exam.filter((c) => c.mail.tray === 'danger').length);
  expect(real).toHaveLength(exam.length - scams.length);
});

test('stricter never burns less and never lets more through', () => {
  const { limits } = content.strict;
  expect(limits).toHaveLength(11);
  expect(limits).toEqual([...new Set(limits)].sort((a, b) => b - a));
  const all = limits.map(mistakes);
  for (const [i, [burned, through]] of all.slice(1).entries()) {
    const [before, open] = all[i] ?? [0, 0];
    expect(burned).toBeGreaterThanOrEqual(before);
    expect(through).toBeLessThanOrEqual(open);
    // Every notch shows something
    expect([burned, through]).not.toEqual([before, open]);
  }
  expect(all[0]?.[0]).toBe(0);
  expect(all.at(-1)?.[1]).toBe(0);
});

test('no limit at all is perfect', () => {
  // A change can only come where a scam stops burning, so these limits are all there is to try
  const limits = Array.from({ length: 4001 }, (_, i) => 200 - i / 10);
  for (const limit of limits) expect(mistakes(limit), String(limit)).not.toEqual([0, 0]);
  const [first, last] = [mistakes(200), mistakes(-200)];
  expect([first[0], last[1]]).toEqual([0, 0]);
});

test('the downloaded numbers alone sort like the game does', () => {
  const file = JSON.parse(modelFile(mails)) as {
    licence: string;
    smooth: number;
    trays: string[];
    words: Record<string, number[]>;
  };
  expect(file.licence).toContain('CC BY-NC 4.0');
  expect(file.smooth).toBe(0.2);
  expect([...file.trays].sort()).toEqual(['danger', 'deliver', 'junk']);
  for (const mail of mails.slice(0, 10)) {
    const text = `${mail.subject}\n${mail.text}`;
    const sums = file.trays.map((_, t) =>
      [...bagOf({ subject: '', text })].reduce((all, w) => all + (file.words[w]?.[t] ?? 0), 0),
    );
    const best = file.trays[sums.indexOf(Math.max(...sums))];
    expect(readOwn(mails, text).tray, mail.subject).toBe(best);
  }
});

test('a text without a known word gets no tray', () => {
  for (const text of ['', '🎉🎉', '123']) expect(readOwn(mails, text).tray).toBeNull();
});
