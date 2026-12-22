export const TAX_RATE = 0.1;

export const totalWithTax = (items) => {
  const subtotal = items.reduce((sum, { price, qty }) => sum + price * qty, 0);
  return Math.round(subtotal * (1 + TAX_RATE));
};
