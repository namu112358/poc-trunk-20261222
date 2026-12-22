import { expect, test } from 'vitest';
import { calcTotal } from './price.js';

test('calcTotal は税込合計を返す', () => {
  expect(calcTotal([{ price: 100, qty: 2 }, { price: 50, qty: 1 }])).toBe(275);
});

test('calcTotal は空のとき 0 を返す', () => {
  expect(calcTotal([])).toBe(0);
});
