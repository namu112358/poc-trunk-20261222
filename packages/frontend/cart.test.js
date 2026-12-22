import { expect, test } from 'vitest';
import { cartLabel } from './cart.js';

test('cartLabel は点数と金額を表示する', () => {
  expect(cartLabel(3, 12000)).toBe('3 点 / ¥12,000');
});
