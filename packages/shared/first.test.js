import { expect, test } from 'vitest';
import { first } from './first.js';

test('最初の要素を返す', () => {
  expect(first([1, 2, 3])).toBe(1);
  expect(first([])).toBeUndefined();
});
