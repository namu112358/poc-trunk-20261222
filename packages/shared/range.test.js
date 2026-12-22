import { expect, test } from 'vitest';
import { range } from './range.js';

test('range が動く', () => {
  expect(range(3)).toEqual([0, 1, 2]);
});
