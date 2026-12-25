import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import companies from './companies.json';

type Text = { subject: string; text: string };
type Mail = Text & { id: number; tray: string; sack: string; from: string; again: Text[] };

const file = 'data/mails.json';
const { licence, mails }: { licence: string; mails: Mail[] } = existsSync(file)
  ? JSON.parse(readFileSync(file, 'utf8'))
  : { licence: '', mails: [] };

const TRAY: Record<string, string> = {
  accounts: 'danger',
  work: 'danger',
  adverts: 'junk',
  orders: 'deliver',
  logins: 'deliver',
};

const texts = mails.flatMap((m) =>
  [m, ...m.again].map((t, way) => ({ name: `${m.id}.${way}`, all: `${t.subject}\n${t.text}` })),
);

const hits = (pattern: RegExp) =>
  texts.flatMap(({ name, all }) => (all.match(pattern) ?? []).map((found) => `${name}: ${found}`));

describe('the emails of Night 4', () => {
  it('has at least 70 emails, each once, in the sack that fits its tray', () => {
    expect(mails.length).toBeGreaterThanOrEqual(70);
    expect(new Set(mails.map((m) => m.id)).size).toBe(mails.length);
    expect(mails.filter((m) => TRAY[m.sack] !== m.tray)).toEqual([]);
  });

  it('has two rewrites of each email', () => {
    expect(mails.length).toBeGreaterThan(0);
    expect(mails.filter((m) => m.again.length !== 2)).toEqual([]);
  });

  it('shows no address that could belong to somebody', () => {
    expect(mails.length).toBeGreaterThan(0);
    expect(mails.filter((m) => !/@\S+\.example>?$/.test(m.from))).toEqual([]);
    expect(hits(/http|www|\S@\S|\d{5,}/gi)).toEqual([]);
    // A phone number can have spaces in it
    expect(hits(/\+\d[\d ().-]{5,}/g)).toEqual([]);
  });

  it('has no broken letters, leftover signs or notes to the writer', () => {
    expect(mails.length).toBeGreaterThan(0);
    expect(hits(/\*\*|###|�|Ã|Å|[\uE000-\uF8FF]|\[(?!link\]|address\]|number\]).*?\]/g)).toEqual(
      [],
    );
  });

  it('names no real company and none of the made-up ones', () => {
    expect(mails.length).toBeGreaterThan(0);
    const plain = (name: string) => name.replace(/[+]/g, '\\$&');
    expect(hits(new RegExp(`(?<!\\w)(${companies.map(plain).join('|')})(?!\\w)`, 'gi'))).toEqual(
      [],
    );
  });

  it('has something to read in every text', () => {
    expect(mails.length).toBeGreaterThan(0);
    expect(texts.filter(({ all }) => all.split(/\s+/).length < 5)).toEqual([]);
  });

  it('carries its licence', () => {
    expect(licence).toContain('CC BY-NC 4.0');
    expect(licence).toContain('PhishFuzzer');
    expect(existsSync('data/LICENSE')).toBe(true);
  });
});
