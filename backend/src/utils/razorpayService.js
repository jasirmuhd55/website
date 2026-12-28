const crypto = require('crypto');
const Razorpay = require('razorpay');

let cachedClient = null;
let cachedKeyId = '';
let cachedKeySecret = '';

function getRazorpayCredentials() {
  const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  return { keyId, keySecret, webhookSecret };
}

function isRazorpayConfigured() {
  const { keyId, keySecret } = getRazorpayCredentials();
  return Boolean(keyId && keySecret);
}

function isWebhookSecretConfigured() {
  const { webhookSecret } = getRazorpayCredentials();
  return Boolean(webhookSecret);
}

function getRazorpayClient() {
  const { keyId, keySecret } = getRazorpayCredentials();
  if (!keyId || !keySecret) {
    const err = new Error(
      'Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.'
    );
    err.statusCode = 503;
    throw err;
  }

  if (!cachedClient || cachedKeyId !== keyId || cachedKeySecret !== keySecret) {
    cachedClient = new Razorpay({
      key_id: keyId,
      key_secret: keySecret
    });
    cachedKeyId = keyId;
    cachedKeySecret = keySecret;
  }

  return cachedClient;
}

function extractRazorpayError(err, fallbackMessage) {
  const message =
    err?.error?.description ||
    err?.error?.reason ||
    err?.message ||
    fallbackMessage;
  const wrapped = new Error(message);
  const status = Number(err?.statusCode);
  wrapped.statusCode = status >= 400 && status < 500 ? 400 : 502;
  return wrapped;
}

function safeCompareHex(expectedHex, receivedHex) {
  if (!expectedHex || !receivedHex) return false;
  const expectedBuf = Buffer.from(String(expectedHex), 'utf8');
  const receivedBuf = Buffer.from(String(receivedHex), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

function isTransientNetworkError(err) {
  const code = String(err?.code || err?.cause?.code || '');
  return (
    code === 'ECONNRESET' ||
    code === 'ETIMEDOUT' ||
    code === 'EAI_AGAIN' ||
    code === 'EPIPE' ||
    code === 'UND_ERR_SOCKET'
  );
}

/**
 * Create a Razorpay order via the official SDK for the server-computed INR total.
 * Retries once on transient socket/network resets so the first click succeeds reliably.
 */
async function createRazorpayOrder({ amountInRupees, receipt, notes = {} }) {
  const amountInPaise = Math.round(Number(amountInRupees) * 100);
  if (!Number.isFinite(amountInPaise) || amountInPaise < 100) {
    const err = new Error('Order total must be at least ₹1.00 for Razorpay checkout.');
    err.statusCode = 400;
    throw err;
  }

  const client = getRazorpayClient();
  const payload = {
    amount: amountInPaise,
    currency: 'INR',
    receipt: String(receipt || `pg_${Date.now()}`).slice(0, 40),
    notes
  };

  let lastErr;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const order = await client.orders.create(payload);
      return {
        ...order,
        amountInPaise: Number(order.amount ?? amountInPaise)
      };
    } catch (err) {
      lastErr = err;
      if (attempt === 0 && isTransientNetworkError(err)) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        continue;
      }
      break;
    }
  }

  throw extractRazorpayError(lastErr, 'Failed to create Razorpay order.');
}

/**
 * Verify Razorpay checkout callback HMAC-SHA256 signature using timingSafeEqual.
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

  return safeCompareHex(expected, razorpay_signature);
}

/**
 * Verify Razorpay webhook HMAC-SHA256 signature against the raw JSON request body.
 */
function verifyWebhookSignature(rawBody, signatureHeader) {
  const { webhookSecret } = getRazorpayCredentials();
  if (!webhookSecret || !signatureHeader || !rawBody) {
    return false;
  }

  const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody), 'utf8');
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(payload)
    .digest('hex');

  return safeCompareHex(expected, signatureHeader);
}

/**
 * Fetch payment from Razorpay and capture it if still authorized.
 */
async function fetchAndCaptureRazorpayPayment(razorpayPaymentId) {
  const client = getRazorpayClient();
  let payment;
  try {
    payment = await client.payments.fetch(razorpayPaymentId);

    if (payment.status === 'authorized') {
      payment = await client.payments.capture(
        razorpayPaymentId,
        payment.amount,
        payment.currency || 'INR'
      );
    }
  } catch (err) {
    throw extractRazorpayError(err, 'Unable to fetch Razorpay payment details.');
  }

  if (payment.status !== 'captured') {
    const err = new Error(
      `Razorpay payment is not captured (status: ${payment.status || 'unknown'}).`
    );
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
  isWebhookSecretConfigured,
  getRazorpayClient,
  createRazorpayOrder,
  verifyRazorpaySignature,
  verifyWebhookSignature,
  fetchAndCaptureRazorpayPayment,
  mapRazorpayPaymentFields
};
