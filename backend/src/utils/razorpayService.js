const crypto = require('crypto');

const RAZORPAY_API_BASE = 'https://api.razorpay.com/v1';

function getRazorpayCredentials() {
  const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();
  return { keyId, keySecret };
}

function isRazorpayConfigured() {
  const { keyId, keySecret } = getRazorpayCredentials();
  return Boolean(keyId && keySecret);
}

function getAuthHeader(keyId, keySecret) {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
}

async function razorpayRequest(path, { method = 'GET', body } = {}) {
  const { keyId, keySecret } = getRazorpayCredentials();
  if (!keyId || !keySecret) {
    const err = new Error('Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.');
    err.statusCode = 503;
    throw err;
  }

  const res = await fetch(`${RAZORPAY_API_BASE}${path}`, {
    method,
    headers: {
      Authorization: getAuthHeader(keyId, keySecret),
      'Content-Type': 'application/json'
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data?.error?.description || data?.error?.reason || `Razorpay API error (${res.status})`;
    const err = new Error(message);
    err.statusCode = res.status >= 400 && res.status < 500 ? 400 : 502;
    throw err;
  }

  return data;
}

/**
 * Create a Razorpay order for the server-computed INR total.
 */
async function createRazorpayOrder({ amountInRupees, receipt, notes = {} }) {
  const amountInPaise = Math.round(Number(amountInRupees) * 100);
  if (!Number.isFinite(amountInPaise) || amountInPaise < 100) {
    const err = new Error('Order total must be at least ₹1.00 for Razorpay checkout.');
    err.statusCode = 400;
    throw err;
  }

  const order = await razorpayRequest('/orders', {
    method: 'POST',
    body: {
      amount: amountInPaise,
      currency: 'INR',
      receipt: String(receipt || `pg_${Date.now()}`).slice(0, 40),
      payment_capture: 1,
      notes
    }
  });

  return {
    ...order,
    amountInPaise
  };
}

/**
 * Verify Razorpay checkout callback HMAC-SHA256 signature.
 */
function verifyRazorpaySignature({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) {
  const { keySecret } = getRazorpayCredentials();
  if (!keySecret || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return false;
  }

  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(String(razorpay_signature), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

/**
 * Fetch payment from Razorpay and ensure it is captured (capturing authorized payments if needed).
 */
async function fetchAndCaptureRazorpayPayment(razorpayPaymentId) {
  let payment = await razorpayRequest(`/payments/${encodeURIComponent(razorpayPaymentId)}`);

  if (payment.status === 'authorized') {
    payment = await razorpayRequest(`/payments/${encodeURIComponent(razorpayPaymentId)}/capture`, {
      method: 'POST',
      body: {
        amount: payment.amount,
        currency: payment.currency || 'INR'
      }
    });
  }

  if (payment.status !== 'captured') {
    const err = new Error(`Razorpay payment is not captured (status: ${payment.status || 'unknown'}).`);
    err.statusCode = 402;
    throw err;
  }

  return payment;
}

/**
 * Map a Razorpay payment payload into PureGlow's Payment table fields.
 */
function mapRazorpayPaymentFields(rpPayment, razorpayOrderId) {
  const rawMethod = String(rpPayment.method || '').toLowerCase();
  let paymentMethod = 'wallet';
  let cardBrand = null;
  let cardLast4 = null;
  let upiId = null;

  if (rawMethod === 'card') {
    paymentMethod = 'card';
    cardBrand = rpPayment.card?.network || rpPayment.card?.issuer || 'Card';
    cardLast4 = rpPayment.card?.last4 || null;
  } else if (rawMethod === 'upi') {
    paymentMethod = 'upi';
    upiId = rpPayment.vpa || null;
  } else if (rawMethod === 'netbanking') {
    paymentMethod = 'wallet';
    cardBrand = rpPayment.bank ? `Netbanking (${rpPayment.bank})` : 'Netbanking';
  } else if (rawMethod === 'wallet') {
    paymentMethod = 'wallet';
    cardBrand = rpPayment.wallet ? `${rpPayment.wallet} Wallet` : 'Razorpay Wallet';
  } else {
    paymentMethod = 'wallet';
    cardBrand = rawMethod ? `Razorpay (${rawMethod})` : 'Razorpay';
  }

  return {
    transaction_id: rpPayment.id,
    payment_method: paymentMethod,
    card_brand: cardBrand,
    card_last4: cardLast4,
    upi_id: upiId,
    gateway_response: {
      gateway: 'razorpay',
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: rpPayment.id,
      razorpay_method: rpPayment.method || null,
      status: rpPayment.status,
      bank: rpPayment.bank || null,
      wallet: rpPayment.wallet || null,
      vpa: rpPayment.vpa || null,
      authorized: true,
      authorizedAt: new Date().toISOString()
    }
  };
}

module.exports = {
  getRazorpayCredentials,
  isRazorpayConfigured,
  createRazorpayOrder,
  verifyRazorpaySignature,
  fetchAndCaptureRazorpayPayment,
  mapRazorpayPaymentFields
};
