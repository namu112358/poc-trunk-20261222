import { expect, test } from 'vitest';
import { badgeText } from './badgeText.js';

test('badgeText が動く', () => {
  expect(badgeText(120)).toBe('99+');
});
