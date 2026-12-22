import { expect, test } from 'vitest';
import { itemCount } from './itemCount.js';

test('itemCount が動く', () => {
  expect(itemCount([{ qty: 2 }, { qty: 3 }])).toBe(5);
});
