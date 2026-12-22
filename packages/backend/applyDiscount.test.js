import { expect, test } from 'vitest';
import { applyDiscount } from './applyDiscount.js';

test('applyDiscount が動く', () => {
  expect(applyDiscount(1000, 0.2)).toBe(800);
});
