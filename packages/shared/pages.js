import { range } from './range.js';

export const pages = (total, size) => range(Math.ceil(total / size));
