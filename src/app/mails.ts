import address from '../../data/mails.json?url';
import type { Mail } from '../rules/mail';

let kept: readonly Mail[] | undefined;

/**
 * The emails of the customs office. They are a file of their own, so that a visitor who never gets
 * that far does not load them. Fetched by address, because a failed import cannot be tried again.
 */
export async function loadMails(): Promise<readonly Mail[]> {
  if (kept) return kept;
  const file = await fetch(address);
  if (!file.ok) throw new Error(`No emails: ${file.status}`);
  const { mails } = (await file.json()) as { mails: Mail[] };
  kept = mails;
  return mails;
}
