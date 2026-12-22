import { isFree } from './isFree.js';

export const shippingFee = (total) => (isFree(total) ? 0 : 500);
