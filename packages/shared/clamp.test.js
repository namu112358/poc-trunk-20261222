import { expect, test } from 'vitest';
import { clamp } from './clamp.js';

test('clamp が動く', () => {
  expect(clamp(11, 0, 10)).toBe(10);
});
