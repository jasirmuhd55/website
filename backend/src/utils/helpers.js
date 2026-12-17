const crypto = require('crypto');

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;
}

function roundMoney(num) {
  return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
}

function detectCardBrand(cardNumberDigits) {
  if (/^4/.test(cardNumberDigits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(cardNumberDigits)) return 'Mastercard';
  if (/^3[47]/.test(cardNumberDigits)) return 'Amex';
  if (/^6(?:011|5)/.test(cardNumberDigits)) return 'Discover';
  return 'Card';
}

function generateOrderNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `PG-${datePart}-${randPart}`;
}

function generateTransactionId(method) {
  const prefix = method === 'upi' ? 'UPI' : method === 'wallet' ? 'WLT' : 'PAY';
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function computeShipping(subtotalAfterDiscount) {
  // Free shipping on orders ₹50+ (matching storefront banner)
  if (subtotalAfterDiscount <= 0) return 0;
  return subtotalAfterDiscount >= 50 ? 0 : 5.99;
}

function computePromoDiscount(subtotal, promoRow) {
  if (!promoRow || !promoRow.is_active) return 0;
  if (promoRow.expires_at && new Date(promoRow.expires_at) < new Date()) return 0;
  if (subtotal < Number(promoRow.min_order_amount || 0)) return 0;

  let discount = 0;
  if (promoRow.discount_type === 'percent') {
    discount = subtotal * (Number(promoRow.discount_value) / 100);
  } else {
    discount = Number(promoRow.discount_value);
  }
  return roundMoney(Math.min(subtotal, Math.max(0, discount)));
}

module.exports = {
  slugify,
  roundMoney,
  detectCardBrand,
  generateOrderNumber,
  generateTransactionId,
  computeShipping,
  computePromoDiscount
};
