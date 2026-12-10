export const DEPARTMENTS = [
  { value: 'design', label: 'Design' },
  { value: 'engineering', label: 'Engineering' },
  { value: 'quality', label: 'Quality' },
  { value: 'sale', label: 'Sale' },
  { value: 'fulfillment', label: 'Fulfillment' },
  { value: 'other', label: 'Other' },
];

const ORDER_STATES = { draft: 'Quotation', sent: 'Quotation Sent', sale: 'Confirmed', done: 'Locked', cancel: 'Cancelled' };

export const formatOrderState = (value) => {
  const normalized = String(value ?? '').trim().toLowerCase();
  if (!normalized) return '';
  return ORDER_STATES[normalized] || normalized.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
};

export const addressOf = (d) => [d?.address_line_1, d?.address_line_2, d?.city, d?.state, d?.pincode].filter(Boolean).join(', ');

export const parseQuantity = (text) => {
  const quantity = Number(text);
  return Number.isFinite(quantity) && quantity > 0 ? quantity : null;
};
