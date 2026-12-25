import type { Mail, Text } from '../rules/mail';
import { make } from './element';

/** Its beginning in one line, cut between two words. */
export function beginning(text: string, letters = 150): string {
  const line = text.replace(/\s+/g, ' ');
  return line.length <= letters ? line : `${line.slice(0, line.lastIndexOf(' ', letters))} …`;
}

/** The whole text of an email. What the cleaning took out is grey, and nothing can be pressed. */
export function written({ text }: Text): HTMLElement {
  const page = document.createElement('p');
  page.className = 'email';
  for (const [i, part] of text.split(/(\[(?:link|address|number)\])/).entries())
    if (i % 2) make('span', 'cut-out', page, part);
    else page.append(part);
  return page;
}

/** Sender and subject, as they stand on the outside. */
export function outside(host: HTMLElement, mail: Mail) {
  make('span', 'from', host, mail.from);
  make('strong', 'subject', host, mail.subject);
}
