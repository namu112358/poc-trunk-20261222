import { formatYen } from '../shared/money.js';

export const cartLabel = (count, total) => `${count} 点 / ${formatYen(total)}`;
