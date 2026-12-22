import { expect, test } from 'vitest';
import { lastTwo } from './lastTwo.js';

test('lastTwo が動く', () => {
  expect(lastTwo([1, 2, 3])).toEqual([2, 3]);
});
