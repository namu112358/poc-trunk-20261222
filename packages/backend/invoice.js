import { calcTotal } from './price.js';

export const createInvoice = (customer, items) => ({ customer, total: calcTotal(items) });
