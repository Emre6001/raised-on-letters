import { expect, test } from 'vitest';
import { findViolations, readSource } from './helpers/boundaries';

test('nlp imports only from nlp', () => {
  expect(findViolations({ 'src/nlp/a.ts': "import x from '../rules/b'" })).toHaveLength(1);
  expect(findViolations({ 'src/nlp/a.ts': "import x from './b'" })).toEqual([]);
});

test('nlp and rules cannot use pixi, the page, the clock or Math.random', () => {
  const banned = [
    "import 'pixi.js'",
    'document.title',
    'window.x',
    'Date.now()',
    'new Date()',
    'Math.random()',
    'performance.now()',
    'setTimeout(f, 1)',
  ];
  for (const source of banned)
    for (const file of ['src/rules/a.ts', 'src/nlp/a.ts'])
      expect(findViolations({ [file]: source }), `${file}: ${source}`).toHaveLength(1);
});

test('rules may use nlp and content', () => {
  const source = "import { cost } from '../nlp/pieces'; import c from '../../content/night1.json'";
  expect(findViolations({ 'src/rules/a.ts': source })).toEqual([]);
});

test('other folders are not restricted', () => {
  expect(findViolations({ 'src/scenes/a.ts': "import 'pixi.js'; Date.now()" })).toEqual([]);
});

test('the real source is clean', () => {
  expect(findViolations(readSource())).toEqual([]);
});
