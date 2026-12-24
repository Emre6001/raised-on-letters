import { expect, test } from 'vitest';
import { fill } from '../../src/ui/fill';

test('values go in as they are, also a name with signs that mean something to a computer', () => {
  expect(fill('{name} is waiting for {n}.', { name: '$& {n}', n: 2 })).toBe(
    '$& {n} is waiting for 2.',
  );
});
