import content from '../../content/desk.json' with { type: 'json' };
import { bag, SMOOTH, type Sorted, sort, train } from '../nlp/classifier';
import { bagOf, copiesOf, learn, type Mail, split, textOf } from './mail';

/** What waits at the customs desk after Night 4. */
export const DESK_ITEMS = ['turkey', 'strict', 'own'] as const;
export type DeskItem = (typeof DESK_ITEMS)[number];

const list = new Intl.ListFormat('en-GB');
/** Names what is not opened yet, or gives null when everything is. */
function naming(line: string, opened: readonly DeskItem[], quote: (name: string) => string) {
  const waiting = DESK_ITEMS.filter((item) => !opened.includes(item));
  const names = list.format(waiting.map((item) => quote(content.items[item])));
  return waiting.length ? line.replace('{items}', () => names) : null;
}

/** The sentence on the page after Night 4. */
export const betweenLine = (opened: readonly DeskItem[]): string =>
  naming(content.between, opened, (name) => `“${name}”`) ?? content.all;

/** The last sentence of Night 4, with the names between ** for bold. */
export const nightLine = (opened: readonly DeskItem[]): string =>
  naming(content.night, opened, (name) => `**${name}**`) ?? '';

const { turkey } = content;
const endings = [...turkey.endings].sort((a, b) => b.length - a.length);

/** The word without its ending, if a real word can be left: two letters and a vowel. */
export function untail(word: string): string {
  const ending = endings.find(
    (e) => word.endsWith(e) && /^(?=.*[aeıioöuü]).{2,}$/.test(word.slice(0, -e.length)),
  );
  return ending ? word.slice(0, -ending.length) : word;
}

/** Whether this piece is the whole ending of the word. */
export const rightTear = (word: string, piece: string): boolean =>
  piece !== '' && untail(word) + piece === word;

/** The letters it learns from, then the three new ones. */
const lessons = (['deliver', 'junk'] as const).flatMap((tray) =>
  turkey[tray].map((text) => ({ tray, words: bag(text) })),
);
const letters = turkey.new.map(({ text }) => bag(text));

export const turkishWords = (): string[] => [
  ...new Set([...lessons.map((l) => l.words), ...letters].flatMap((words) => [...words])),
];
export const differentWords = (torn: boolean): number =>
  new Set(turkishWords().map((word) => (torn ? untail(word) : word))).size;

/** Sorts the three new letters with what it knows so far. The English emails stay known. */
export function readTurkish(
  mails: readonly Mail[],
  knows: 'english' | 'turkish' | 'torn',
): Sorted[] {
  const form = (words: ReadonlySet<string>) =>
    knows === 'torn' ? new Set([...words].map(untail)) : words;
  const english = copiesOf(mails).map((c) => ({ tray: c.mail.tray, words: bagOf(textOf(c)) }));
  const turkish = lessons.map(({ tray, words }) => ({ tray, words: form(words) }));
  const model = train(knows === 'english' ? english : [...english, ...turkish]);
  return letters.map((words) => sort(model, form(words)));
}

/** The pencil translation of a slip, with this word where the ending -en stands. */
export const slipSays = (slip: number, word: string): string =>
  (turkey.slips[slip]?.note ?? '').replace(/\bthe\b/gi, (the) =>
    the === 'The' ? word.charAt(0).toUpperCase() + word.slice(1) : word,
  );
export const fits = (word: string): boolean =>
  turkey.slips.every(({ note }, i) => slipSays(i, word) === note);

/** For every email of the exam, whether it burns: the real ones and the scams. */
export type Burning = { real: boolean[]; scams: boolean[] };

/**
 * The exam without twins from Night 4. An email burns when "danger" beats its best other tray by
 * more than the limit.
 */
export function strictness(mails: readonly Mail[]): (limit: number) => Burning {
  const { practice, exam } = split(mails, true);
  const model = learn(practice);
  const danger = model.trays.indexOf('danger');
  const lead = (scam: boolean) =>
    exam
      .filter((c) => (c.mail.tray === 'danger') === scam)
      .map((c) => {
        const { scores } = sort(model, bagOf(textOf(c)));
        return (scores[danger] ?? 0) - Math.max(...scores.filter((_, t) => t !== danger));
      });
  const [real, scams] = [lead(false), lead(true)];
  return (limit) => ({ real: real.map((by) => by > limit), scams: scams.map((by) => by > limit) });
}

/** Sorts any text with everything it has read: all emails and all rewrites. */
export const readOwn = (mails: readonly Mail[], text: string): Sorted =>
  sort(learn(copiesOf(mails)), bag(text));

/** What it learned, as JSON: for every word one number per tray. The highest sum wins. */
export function modelFile(mails: readonly Mail[]): string {
  const { trays, likely } = learn(copiesOf(mails));
  const words = Object.fromEntries(
    [...likely].map(([word, row]) => [word, row.map((n) => Number(n.toFixed(4)))]),
  );
  return JSON.stringify({ licence: content.own.licence, smooth: SMOOTH, trays, words });
}
