import content from '../../content/night4.json' with { type: 'json' };
import { bag, type Sorter, sort, train } from '../nlp/classifier';
import { makeRng } from '../nlp/rng';

export type Tray = 'deliver' | 'junk' | 'danger';
export const TRAYS: readonly Tray[] = ['deliver', 'junk', 'danger'];
export type Text = { subject: string; text: string };
export type Mail = Text & {
  /** The number in PhishFuzzer. */
  id: number;
  tray: Tray;
  sack: 'accounts' | 'work' | 'adverts' | 'orders' | 'logins';
  from: string;
  /** The same email in the words of an AI, once short and once longer. */
  again: [Text, Text];
};

/** One way of writing an email: 0 is the email itself, 1 and 2 are its rewrites. */
export type Copy = { mail: Mail; way: 0 | 1 | 2 };
const WAYS = [0, 1, 2] as const;
export const textOf = ({ mail, way }: Copy): Text => (way ? mail.again[way - 1] : null) ?? mail;

/** Subject and text, without the marks that the cleaning put in. */
export const bagOf = (t: Text): Set<string> =>
  bag(`${t.subject}\n${t.text}`.replace(/\[(link|address|number)\]/g, ' '));

export const learn = (copies: readonly Copy[]): Sorter =>
  train(copies.map((c) => ({ tray: c.mail.tray, words: bagOf(textOf(c)) })));

export const copiesOf = (mails: readonly Mail[]): Copy[] =>
  mails.flatMap((mail) => WAYS.map((way) => ({ mail, way })));

export type Exam = { practice: Copy[]; exam: Copy[] };

function shuffled<T>(list: readonly T[], seed: number): T[] {
  const next = makeRng(seed);
  const all = [...list];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [all[i], all[j]] = [all[j] as T, all[i] as T];
  }
  return all;
}

/** Draws the exam from one mixed pile. `tied` keeps an email and its rewrites on the same side. */
export function split(mails: readonly Mail[], tied: boolean, seed = content.seed): Exam {
  const all = tied ? copiesOf(shuffled(mails, seed)) : shuffled(copiesOf(mails), seed);
  return { exam: all.slice(0, content.exam), practice: all.slice(content.exam) };
}

export type Score = { right: number; of: number; marks: boolean[] };
export function examine({ practice, exam }: Exam): Score {
  const model = learn(practice);
  const marks = exam.map((c) => sort(model, bagOf(textOf(c))).tray === c.mail.tray);
  return { right: marks.filter(Boolean).length, of: exam.length, marks };
}

/** For every exam text, whether another copy of the same email is in practice. */
export const twinsIn = ({ practice, exam }: Exam): boolean[] =>
  exam.map((c) => practice.some((other) => other.mail === c.mail));

/** The words of both texts that fewer than a fifth of all texts have. */
export function shared(a: Copy, b: Copy, mails: readonly Mail[]): string[] {
  const texts = copiesOf(mails).map((c) => bagOf(textOf(c)));
  const other = bagOf(textOf(b));
  const rare = (word: string) => texts.filter((t) => t.has(word)).length < texts.length / 5;
  return [...bagOf(textOf(a))].filter((word) => other.has(word) && rare(word));
}
