import { expect, test } from 'vitest';
import { shippingFee } from './shippingFee.js';

test('shippingFee が動く', () => {
  expect(shippingFee(1000)).toBe(500);
});
