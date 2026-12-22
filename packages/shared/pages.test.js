import { expect, test } from 'vitest';
import { pages } from './pages.js';

test('pages が動く', () => {
  expect(pages(25, 10)).toEqual([0, 1, 2]);
});
