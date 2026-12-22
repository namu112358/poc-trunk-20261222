import { expect, test } from 'vitest';
import { totalWithTax } from './price.js';

test('totalWithTax は税込合計を返す', () => {
  expect(totalWithTax([{ price: 100, qty: 2 }, { price: 50, qty: 1 }])).toBe(275);
});

test('totalWithTax は空のとき 0 を返す', () => {
  expect(totalWithTax([])).toBe(0);
});
