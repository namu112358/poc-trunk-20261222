import { last } from './last.js';

export const lastTwo = (a) => [last(a.slice(0, -1)), last(a)];
