import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const ALLOWED: Record<string, string[]> = {
  'src/nlp/': ['src/nlp/'],
  'src/rules/': ['src/rules/', 'src/nlp/', 'content/'],
};

// The page, the clock and unseeded randomness make a rule impossible to replay.
const BANNED =
  /\b(?:document|window|localStorage|navigator|performance|setTimeout|setInterval|requestAnimationFrame)\b|\bDate\b|\bMath\.random\b/;

const IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])([^'"]+)\1/g;

const withoutComments = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

export function findViolations(files: Record<string, string>): string[] {
  const found: string[] = [];
  for (const [path, source] of Object.entries(files)) {
    const area = Object.keys(ALLOWED).find((prefix) => path.startsWith(prefix));
    if (!area) continue;
    const code = withoutComments(source);
    for (const [, , target = ''] of code.matchAll(IMPORT)) {
      const full = target.startsWith('.') ? posix.join(posix.dirname(path), target) : target;
      if (!ALLOWED[area]?.some((prefix) => full.startsWith(prefix)))
        found.push(`${path} imports ${target}`);
    }
    const banned = code.replace(IMPORT, '').match(BANNED);
    if (banned) found.push(`${path} uses ${banned[0]}`);
  }
  return found;
}

export function readSource(): Record<string, string> {
  const files: Record<string, string> = {};
  for (const entry of readdirSync(join(ROOT, 'src'), { recursive: true, encoding: 'utf8' })) {
    if (!entry.endsWith('.ts')) continue;
    const path = posix.join('src', entry.replaceAll('\\', '/'));
    files[path] = readFileSync(join(ROOT, path), 'utf8');
  }
  return files;
}
