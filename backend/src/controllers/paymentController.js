const jwt = require('jsonwebtoken');
const { prisma } = require('../config/db');
const OrderModel = require('../models/Order');
const PaymentModel = require('../models/Payment');
const ProductModel = require('../models/Product');
const EmailVerificationModel = require('../models/EmailVerification');
const { JWT_SECRET, normalizeEmail } = require('../utils/authHelpers');
const { sendAdminOrderWhatsApp } = require('../utils/whatsappService');
const { logServerError } = require('../utils/safeLogger');
const {
  roundMoney,
  generateOrderNumber,
  computeShipping
} = require('../utils/helpers');
const {
  getRazorpayCredentials,
  isRazorpayConfigured,
  isWebhookSecretConfigured,
  createRazorpayOrder,
  verifyRazorpaySignature,
  verifyWebhookSignature,
  fetchAndCaptureRazorpayPayment,
  mapRazorpayPaymentFields
} = require('../utils/razorpayService');

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function mergeCartItems(items) {
  const mergedMap = new Map();
  for (const item of items) {
    const pid = Number(item.productId);
    const qty = parseInt(item.quantity, 10);
    mergedMap.set(pid, (mergedMap.get(pid) || 0) + qty);
  }
  return mergedMap;
}

function verifyCheckoutEmailJwt(verificationToken, cleanEmail) {
  if (!verificationToken) {
    throw createHttpError(
      400,
      'Please verify your email address with a verification code before placing your order.'
    );
  }

  let decodedVerification;
  try {
    decodedVerification = jwt.verify(String(verificationToken), JWT_SECRET);
  } catch {
    throw createHttpError(
      403,
      'Email verification expired or invalid. Please request a new verification code.'
    );
  }

  if (
    decodedVerification.purpose !== 'checkout_email' ||
    decodedVerification.email !== cleanEmail
  ) {
    throw createHttpError(
      403,
      'Email verification does not match this checkout email. Please verify again.'
    );
  }

  return decodedVerification;
}

async function computeOrderPricingFromDb(dbClient, items) {
  const mergedMap = mergeCartItems(items);
  const orderLines = [];
  let subtotal = 0;

  for (const [productId, quantity] of mergedMap.entries()) {
    const product = await ProductModel.findForCheckout(dbClient, productId);

    if (!product || !product.is_active) {
      throw createHttpError(404, `Product #${productId} is no longer available.`);
    }

    if (product.stock_quantity < quantity) {
      throw createHttpError(
        409,
        `Only ${product.stock_quantity} unit(s) left in stock for "${product.name}".`
      );
    }

    const unitPrice = roundMoney(product.price);
    const lineTotal = roundMoney(unitPrice * quantity);
    subtotal = roundMoney(subtotal + lineTotal);

    orderLines.push({
      product_id: product.id,
      product_name: product.name,
      product_sku: product.sku || null,
      variant_label: product.size_label || null,
      product_image: product.image_url,
      unit_price: unitPrice,
      quantity,
      line_total: lineTotal
    });
  }

  const shippingAmount = roundMoney(computeShipping(subtotal));
  const totalAmount = roundMoney(subtotal + shippingAmount);

  return {
    orderLines,
    subtotal,
    shippingAmount,
    totalAmount
  };
}

async function loadFullOrder(orderId) {
  const [order, items, payment] = await Promise.all([
    OrderModel.findById(orderId),
    OrderModel.findItemsByOrderId(orderId),
    PaymentModel.findPublicByOrderId(orderId)
  ]);

  if (!order) return null;
  return {
    ...order,
    items,
    payment
  };
}

/**
 * Idempotently mark a PENDING order as PAID, store razorpay_payment_id,
 * record Payment details, and deduct product stock atomically in a single DB transaction.
 */
async function settleOrderPayment({
  razorpayOrderId,
  razorpayPaymentId,
  paymentEntity = null,
  source = 'verify'
}) {
  const txResult = await prisma.$transaction(async (tx) => {
    const order = await OrderModel.findByRazorpayOrderIdInTx(tx, razorpayOrderId);
    if (!order) {
      return { found: false, transitioned: false, alreadyPaid: false, orderId: null };
    }

    if (order.payment_status === 'paid') {
      return { found: true, transitioned: false, alreadyPaid: true, orderId: order.id };
    }

    if (order.payment_status === 'refunded' || order.order_status === 'cancelled') {
      return { found: true, transitioned: false, alreadyPaid: false, skipped: true, orderId: order.id };
    }

    if (paymentEntity && paymentEntity.amount !== undefined && paymentEntity.amount !== null) {
      const expectedPaise = Math.round(Number(order.total_amount) * 100);
      const currency = String(paymentEntity.currency || 'INR').toUpperCase();
      if (Number(paymentEntity.amount) !== expectedPaise || currency !== 'INR') {
        throw createHttpError(
          409,
          'Paid Razorpay amount does not match the order total.'
        );
      }
    }

    const flipped = await OrderModel.markPaidIfPendingInTx(tx, order.id, razorpayPaymentId);
    if (!flipped) {
      const latest = await OrderModel.findByIdInTx(tx, order.id);
      return {
        found: true,
        transitioned: false,
        alreadyPaid: latest?.payment_status === 'paid',
        skipped: latest?.payment_status !== 'paid',
        orderId: order.id
      };
    }

    for (const item of order.items) {
      if (!item.product_id) continue;
      const deducted = await ProductModel.deductStockIfAvailable(tx, item.product_id, item.quantity);
      if (!deducted) {
        throw createHttpError(409, `Insufficient stock for "${item.product_name}".`);
      }
    }

    if (razorpayPaymentId) {
      const existingPayment = await tx.payment.findUnique({
        where: { transaction_id: razorpayPaymentId }
      });

      if (!existingPayment) {
        const rpFields = paymentEntity
          ? mapRazorpayPaymentFields(paymentEntity, razorpayOrderId)
          : {
              transaction_id: razorpayPaymentId,
              payment_method: 'wallet',
              card_brand: 'Razorpay',
              card_last4: null,
              upi_id: null,
              gateway_response: {
                gateway: 'razorpay',
                source,
                razorpay_order_id: razorpayOrderId,
                razorpay_payment_id: razorpayPaymentId,
                status: 'captured',
                authorized: true,
                authorizedAt: new Date().toISOString()
              }
            };

        await PaymentModel.create(tx, {
          order_id: order.id,
          ...rpFields,
          amount: Number(order.total_amount)
        });
      }
    }

    return { found: true, transitioned: true, alreadyPaid: false, skipped: false, orderId: order.id };
  });

  if (!txResult.found || !txResult.orderId) {
    return { ...txResult, order: null };
  }

  const fullOrder = await loadFullOrder(txResult.orderId);

  if (txResult.transitioned && fullOrder) {
    sendAdminOrderWhatsApp(fullOrder, null, { onlyIfAutoEnabled: true }).catch((err) => {
      logServerError('[WHATSAPP] Admin order notification failed:', err);
    });
  }

  return { ...txResult, order: fullOrder };
}

const paymentController = {
  /**
   * POST /api/payments/create-order
   * Calculates totals strictly from DB prices, creates a Razorpay order,
   * saves a PENDING order in MySQL, and returns checkout options.
   */
  async createOrder(req, res) {
    if (!isRazorpayConfigured()) {
      return res.status(503).json({
        error: 'Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.'
      });
    }

    const { items, shipping, verificationToken } = req.body;
    const cleanEmail = normalizeEmail(shipping.customer_email);

    try {
      const decodedVerification = verifyCheckoutEmailJwt(verificationToken, cleanEmail);
      const verificationRecord = await EmailVerificationModel.findLatestByIdAndEmail(
        decodedVerification.verificationId,
        cleanEmail
      );
      if (
        !verificationRecord ||
        !verificationRecord.verified_at ||
        verificationRecord.consumed_at ||
        new Date(verificationRecord.expires_at) <= new Date()
      ) {
        return res.status(403).json({
          error: 'Email verification expired or was already used. Please verify your email again.'
        });
      }

      const pricing = await computeOrderPricingFromDb(prisma, items);
      const orderNumber = generateOrderNumber();

      const rpOrder = await createRazorpayOrder({
        amountInRupees: pricing.totalAmount,
        receipt: orderNumber,
        notes: {
          order_number: orderNumber,
          customer_email: cleanEmail
        }
      });

      const authenticatedCustomerId =
        req.user?.accountType === 'customer' && Number.isInteger(Number(req.user.id))
          ? Number(req.user.id)
          : null;

      const orderId = await prisma.$transaction(async (tx) => {
        const createdOrderId = await OrderModel.create(tx, {
          order_number: orderNumber,
          customer_id: authenticatedCustomerId,
          customer_name: String(shipping.customer_name).trim(),
          customer_email: cleanEmail,
          customer_phone: String(shipping.customer_phone).trim(),
          address_line1: String(shipping.address_line1).trim(),
          address_line2: shipping.address_line2 ? String(shipping.address_line2).trim() : null,
          city: String(shipping.city).trim(),
          state: String(shipping.state).trim(),
          postal_code: String(shipping.postal_code).trim(),
          country: shipping.country ? String(shipping.country).trim() : 'India',
          delivery_notes: shipping.delivery_notes ? String(shipping.delivery_notes).trim() : null,
          subtotal: pricing.subtotal,
          shipping_amount: pricing.shippingAmount,
          total_amount: pricing.totalAmount,
          order_status: 'pending',
          payment_status: 'pending',
          razorpay_order_id: rpOrder.id
        });

        await OrderModel.createItems(tx, createdOrderId, pricing.orderLines);
        return createdOrderId;
      });

      const { keyId } = getRazorpayCredentials();

      return res.status(201).json({
        orderId,
        orderNumber,
        razorpayOrderId: rpOrder.id,
        amount: rpOrder.amountInPaise,
        amountInRupees: pricing.totalAmount,
        currency: rpOrder.currency || 'INR',
        keyId,
        prefill: {
          name: String(shipping.customer_name).trim(),
          email: cleanEmail,
          contact: String(shipping.customer_phone).trim()
        }
      });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      logServerError('Create payment order error:', err);
      return res.status(500).json({ error: 'Unable to initialize Razorpay payment.' });
    }
  },

  /**
   * POST /api/payments/verify
   * Verifies Razorpay HMAC-SHA256 signature with timingSafeEqual and
   * atomically marks the order PAID + deducts stock idempotently.
   */
  async verifyPayment(req, res) {
    if (!isRazorpayConfigured()) {
      return res.status(503).json({
        error: 'Razorpay is not configured on the server.'
      });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    const isValidSignature = verifyRazorpaySignature({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    });

    if (!isValidSignature) {
      return res.status(400).json({
        error: 'Razorpay payment signature verification failed.'
      });
    }

    try {
      const existingOrder = await prisma.order.findUnique({
        where: { razorpay_order_id }
      });

      if (!existingOrder) {
        return res.status(404).json({ error: 'Order not found for this Razorpay order ID.' });
      }

      if (existingOrder.payment_status === 'paid') {
        const fullOrder = await loadFullOrder(existingOrder.id);
        return res.json({
          message: 'Payment already verified and order confirmed.',
          alreadyPaid: true,
          order: fullOrder
        });
      }

      const rpPayment = await fetchAndCaptureRazorpayPayment(razorpay_payment_id);
      if (rpPayment.order_id !== razorpay_order_id) {
        return res.status(400).json({
          error: 'Razorpay payment does not match the created order.'
        });
      }

      const settled = await settleOrderPayment({
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: rpPayment.id,
        paymentEntity: rpPayment,
        source: 'verify'
      });

      if (!settled.found || !settled.order) {
        return res.status(404).json({ error: 'Order not found for this Razorpay order ID.' });
      }

      if (settled.skipped) {
        return res.status(409).json({
          error: `Order cannot be marked as paid (current status: ${settled.order.payment_status}).`
        });
      }

      return res.json({
        message: settled.alreadyPaid
          ? 'Payment already verified and order confirmed.'
          : 'Payment verified and order confirmed!',
        alreadyPaid: settled.alreadyPaid,
        order: settled.order
      });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      logServerError('Verify Razorpay payment error:', err);
      return res.status(500).json({ error: 'Unable to verify Razorpay payment.' });
    }
  },

  /**
   * POST /api/payments/webhook
   * Mounted with express.raw({ type: 'application/json' }) before express.json().
   * Verifies x-razorpay-signature using RAZORPAY_WEBHOOK_SECRET and handles
   * payment.captured / order.paid idempotently.
   */
  async handleWebhook(req, res) {
    if (!isWebhookSecretConfigured()) {
      return res.status(503).json({
        error: 'RAZORPAY_WEBHOOK_SECRET is not configured on the server.'
      });
    }

    const signatureHeader = req.headers['x-razorpay-signature'];
    const rawBody = req.body;

    if (!Buffer.isBuffer(rawBody)) {
      return res.status(400).json({ error: 'Invalid webhook payload format.' });
    }

    if (!verifyWebhookSignature(rawBody, signatureHeader)) {
      return res.status(400).json({ error: 'Invalid Razorpay webhook signature.' });
    }

    let event;
    try {
      event = JSON.parse(rawBody.toString('utf8'));
    } catch {
      return res.status(400).json({ error: 'Malformed webhook JSON payload.' });
    }

    const eventName = event?.event;
    if (eventName !== 'payment.captured' && eventName !== 'order.paid') {
      return res.status(200).json({ received: true, ignored: true });
    }

    const paymentEntity = event?.payload?.payment?.entity || null;
    const orderEntity = event?.payload?.order?.entity || null;
    const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id || null;
    const razorpayPaymentId = paymentEntity?.id || null;

    if (!razorpayOrderId) {
      return res.status(200).json({ received: true, ignored: true });
    }

    try {
      await settleOrderPayment({
        razorpayOrderId,
        razorpayPaymentId,
        paymentEntity,
        source: `webhook:${eventName}`
      });
      return res.status(200).json({ received: true });
    } catch (err) {
      logServerError(`[RAZORPAY WEBHOOK] Failed handling ${eventName}:`, err);
      if (err.statusCode === 409) {
        return res.status(200).json({ received: true, conflict: err.message });
      }
      return res.status(500).json({ error: 'Webhook processing error.' });
    }
  }
};

module.exports = paymentController;
