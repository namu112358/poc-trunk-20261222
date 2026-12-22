import { expect, test } from 'vitest';
import { createInvoice } from './invoice.js';

test('createInvoice は宛先と税込合計を持つ', () => {
  expect(createInvoice('A 社', [{ price: 100, qty: 1 }])).toEqual({ customer: 'A 社', total: 110 });
});
