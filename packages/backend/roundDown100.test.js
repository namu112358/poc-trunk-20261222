import { expect, test } from 'vitest';
import { roundDown100 } from './roundDown100.js';

test('roundDown100 が動く', () => {
  expect(roundDown100(1299)).toBe(1200);
});
