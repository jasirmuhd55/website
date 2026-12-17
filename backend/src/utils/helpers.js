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

function computeShipping(subtotal) {
  // Free shipping on orders ₹50+ (matching storefront banner)
  if (subtotal <= 0) return 0;
  return subtotal >= 50 ? 0 : 5.99;
}

module.exports = {
  slugify,
  roundMoney,
  detectCardBrand,
  generateOrderNumber,
  generateTransactionId,
  computeShipping
};
