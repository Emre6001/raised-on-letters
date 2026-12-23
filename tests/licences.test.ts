import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const flat = (path: string) => readFileSync(path, 'utf8').replace(/\s+/g, ' ').trim();

/** What ends up in the finished game, as `vite build` with `build.license` lists it, and the font. */
test.each([
  '@fontsource/alegreya',
  'colord',
  'earcut',
  'eventemitter3',
  'ismobilejs',
  'parse-svg-path',
  'pixi.js',
])('the site carries the licence of %s', (name) => {
  let own: string | null = null;
  try {
    own = flat(`node_modules/${name}/LICENSE`);
  } catch {
    // colord keeps its licence only in its package page
  }
  const site = flat('public/licences.txt');
  expect(site).toContain(name);
  if (own) expect(site).toContain(own);
});
