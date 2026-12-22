import { expect, test } from 'vitest';
import { plural } from './plural.js';

test('plural が動く', () => {
  expect(plural(2, '点')).toBe('2 点');
});
