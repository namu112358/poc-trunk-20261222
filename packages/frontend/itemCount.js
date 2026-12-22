export const itemCount = (items) => items.reduce((n, { qty }) => n + qty, 0);
