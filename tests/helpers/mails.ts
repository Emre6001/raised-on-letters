import { readFileSync } from 'node:fs';
import type { Mail } from '../../src/rules/mail';

/** The emails that ship with the game. */
export const mails: readonly Mail[] = JSON.parse(readFileSync('data/mails.json', 'utf8')).mails;
