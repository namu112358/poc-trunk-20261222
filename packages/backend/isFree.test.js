import { expect, test } from 'vitest';
import { isFree } from './isFree.js';

test('isFree が動く', () => {
  expect(isFree(0)).toBe(true);
});
