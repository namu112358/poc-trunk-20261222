import { expect, test } from 'vitest';
import { sum } from './sum.js';

test('sum が動く', () => {
  expect(sum([1, 2, 3])).toBe(6);
});
