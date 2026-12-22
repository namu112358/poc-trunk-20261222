import { totalWithTax } from './price.js';

export const createInvoice = (customer, items) => ({ customer, total: totalWithTax(items) });
