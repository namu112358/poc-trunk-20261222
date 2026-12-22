import { expect, test } from 'vitest';
import { isZeroTotal } from './isZeroTotal.js';

test('isZeroTotal が動く', () => {
  expect(isZeroTotal(0)).toBe(true);
});
