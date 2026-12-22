import { expect, test } from 'vitest';
import { taxOf } from './taxOf.js';

test('taxOf が動く', () => {
  expect(taxOf(1000)).toBe(100);
});
