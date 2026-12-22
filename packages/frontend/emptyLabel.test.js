import { expect, test } from 'vitest';
import { emptyLabel } from './emptyLabel.js';

test('emptyLabel が動く', () => {
  expect(emptyLabel()).toBe('カートは空です');
});
