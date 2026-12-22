import { expect, test } from 'vitest';
import { formatYen } from './money.js';

test('formatYen は 3 桁区切りで表示する', () => {
  expect(formatYen(1234567)).toBe('¥1,234,567');
});
