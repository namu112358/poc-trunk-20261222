import { TAX_RATE } from './price.js';

export const taxOf = (subtotal) => Math.round(subtotal * TAX_RATE);
