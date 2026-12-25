import { expect, test } from 'vitest';
import content from '../../content/desk.json';
import data from '../../data/mails.json';
import { bag } from '../../src/nlp/classifier';
import {
  betweenLine,
  DESK_ITEMS,
  differentWords,
  fits,
  nightLine,
  readTurkish,
  rightTear,
  slipSays,
  turkishWords,
  untail,
} from '../../src/rules/desk';
import type { Mail } from '../../src/rules/mail';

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
  kapınızda: 'kapınız',
  hastanede: 'hastane',
  pazardan: 'pazar',
  mutfakta: 'mutfak',
  masada: 'masa',
  mağazamızda: 'mağazamız',
  mağazadan: 'mağaza',
  kenarında: 'kenarın',
  montlarda: 'montlar',
  bizden: 'biz',
  mağazada: 'mağaza',
  alışverişte: 'alışveriş',
  yüzde: 'yüz',
  marketten: 'market',
  telefonlarda: 'telefonlar',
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
