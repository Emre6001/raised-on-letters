import type { Mail, Text } from '../rules/mail';
import { make } from './element';

/** Its beginning in one line, cut between two words. */
export function beginning(text: string, letters = 150): string {
  const line = text.replace(/\s+/g, ' ');
  return line.length <= letters ? line : `${line.slice(0, line.lastIndexOf(' ', letters))} …`;
}

const PARTS = /(\[(?:link|address|number)\]|\p{L}+(?:['’]\p{L}+)*)/u;

/**
 * A whole email. What the cleaning took out is grey, and nothing can be pressed. The marked words
 * are inked where they first stand.
 */
export function written(mail: Text, marked: readonly string[] = []): HTMLElement {
  const page = document.createElement('div');
  page.className = 'email';
  const left = new Set(marked);
  const write = (host: HTMLElement, text: string) => {
    for (const [i, part] of text.split(PARTS).entries())
      if (i % 2 && part.startsWith('[')) make('span', 'cut-out', host, part);
      else if (i % 2 && left.delete(part.toLowerCase())) make('mark', '', host, part);
      else host.append(part);
  };
  write(make('strong', '', page), mail.subject);
  write(make('p', '', page), mail.text);
  return page;
}

/** Sender and subject, as they stand on the outside. */
export function outside(host: HTMLElement, mail: Mail) {
  make('span', 'from', host, mail.from);
  make('strong', 'subject', host, mail.subject);
}
