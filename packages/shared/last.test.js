import { expect, test } from 'vitest';
import { last } from './last.js';

test('last が動く', () => {
  expect(last([1, 2])).toBe(2);
});
