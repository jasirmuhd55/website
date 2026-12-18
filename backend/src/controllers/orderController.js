const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { prisma } = require('../config/db');
const OrderModel = require('../models/Order');
const PaymentModel = require('../models/Payment');
const ProductModel = require('../models/Product');
const EmailVerificationModel = require('../models/EmailVerification');
const { JWT_SECRET, normalizeEmail } = require('../utils/authHelpers');
const { maskEmail, sendCheckoutOtp } = require('../utils/emailService');
const { sendAdminOrderWhatsApp } = require('../utils/whatsappService');
const { logServerError } = require('../utils/safeLogger');
const {
  getRazorpayCredentials,
  isRazorpayConfigured,
  createRazorpayOrder,
  verifyRazorpaySignature,
  fetchAndCaptureRazorpayPayment,
  mapRazorpayPaymentFields
} = require('../utils/razorpayService');
const {
  roundMoney,
  detectCardBrand,
  generateOrderNumber,
  generateTransactionId,
  computeShipping
} = require('../utils/helpers');

const OTP_TTL_MS = 10 * 60 * 1000;
const VERIFIED_TOKEN_TTL_MS = 20 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Validate online payment details beyond basic schema shape (Razorpay or sandbox fallback).
 */
function validatePaymentDetails(payment) {
  const razorpayReady = isRazorpayConfigured();

  if (payment.method === 'razorpay') {
    if (
      !payment.razorpay_order_id ||
      !payment.razorpay_payment_id ||
      !payment.razorpay_signature
    ) {
      return 'Incomplete Razorpay payment verification details.';
    }
    return null;
  }

  if (razorpayReady) {
    return 'Please complete payment using Razorpay checkout.';
  }

  if (payment.method === 'card') {
    const digits = String(payment.cardNumber || '').replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) {
      return 'Please enter a valid 13–19 digit card number.';
    }
    if (!payment.cardHolder || !String(payment.cardHolder).trim()) {
      return 'Cardholder name is required.';
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(String(payment.expiry || '').trim())) {
      return 'Card expiry must be in MM/YY format.';
    }
    const cvv = String(payment.cvv || '').replace(/\D/g, '');
    if (cvv.length < 3 || cvv.length > 4) {
      return 'Please enter a valid 3 or 4 digit CVV.';
    }
  }

  if (payment.method === 'upi') {
    const upiId = String(payment.upiId || '').trim();
    if (!/^[\w.\-]{2,}@[\w]{2,}$/.test(upiId)) {
      return 'Please enter a valid UPI ID (e.g. name@upi).';
    }
  }

  return null;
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

function mergeCartItems(items) {
  const mergedMap = new Map();
  for (const item of items) {
    const pid = Number(item.productId);
    const qty = parseInt(item.quantity, 10);
    mergedMap.set(pid, (mergedMap.get(pid) || 0) + qty);
  }
  return mergedMap;
}

async function computeOrderPricing(dbClient, items, { deductStock = false } = {}) {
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

    if (deductStock) {
      const deducted = await ProductModel.deductStockIfAvailable(dbClient, product.id, quantity);
      if (!deducted) {
        throw createHttpError(409, `Insufficient stock for "${product.name}".`);
      }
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

const orderController = {
  async validateCart(req, res) {
    try {
      const { items } = req.body;
      const mergedMap = mergeCartItems(items);
      const ids = Array.from(mergedMap.keys());
      const dbProducts = await ProductModel.findManyActiveByIds(ids);
      const byId = new Map(dbProducts.map((p) => [p.id, p]));

      const validatedItems = [];
      const adjustments = [];
      let subtotal = 0;

      for (const [productId, requestedQty] of mergedMap.entries()) {
        const product = byId.get(productId);
        if (!product || !product.is_active || product.stock_quantity <= 0) {
          adjustments.push({
            productId,
            reason: 'out_of_stock',
            message: `${product?.name || 'An item'} is currently out of stock and was removed.`
          });
          continue;
        }

        const clampedQty = Math.min(requestedQty, product.stock_quantity);
        if (clampedQty < requestedQty) {
          adjustments.push({
            productId,
            reason: 'stock_capped',
            message: `Only ${product.stock_quantity} unit(s) available for "${product.name}".`
          });
        }

        const unitPrice = roundMoney(product.price);
        subtotal = roundMoney(subtotal + unitPrice * clampedQty);

        validatedItems.push({
          id: product.id,
          name: product.name,
          price: unitPrice,
          image_url: product.image_url,
          size_label: product.size_label,
          stock_quantity: product.stock_quantity,
          quantity: clampedQty
        });
      }

      const shipping = roundMoney(computeShipping(subtotal));
      const total = roundMoney(subtotal + shipping);

      return res.json({
        items: validatedItems,
        adjustments,
        subtotal,
        shipping,
        total
      });
    } catch (err) {
      logServerError('Cart validate error:', err);
      return res.status(500).json({ error: 'Unable to validate cart items.' });
    }
  },

  async sendEmailVerification(req, res) {
    try {
      const cleanEmail = normalizeEmail(req.body.email);

      const code = String(crypto.randomInt(100000, 1000000));
      const otpHash = await bcrypt.hash(code, 10);
      const expiresAt = new Date(Date.now() + OTP_TTL_MS);

      await EmailVerificationModel.invalidatePendingForEmail(cleanEmail);
      const record = await EmailVerificationModel.create({
        email: cleanEmail,
        otpHash,
        expiresAt
      });

      const delivery = await sendCheckoutOtp(cleanEmail, code);

      return res.json({
        verificationId: record.id,
        maskedEmail: maskEmail(cleanEmail),
        expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
        deliveryMode: delivery.deliveryMode,
        ...(process.env.NODE_ENV !== 'production' && delivery.sandboxCode
          ? { sandboxCode: delivery.sandboxCode }
          : {})
      });
    } catch (err) {
      logServerError('Send checkout verification error:', err);
      return res.status(500).json({ error: 'Failed to send verification code.' });
    }
  },

  async verifyEmailCode(req, res) {
    try {
      const { verificationId, email, code } = req.body;
      const cleanEmail = normalizeEmail(email);
      const cleanCode = String(code).trim();

      const record = await EmailVerificationModel.findLatestByIdAndEmail(verificationId, cleanEmail);
      if (!record || record.consumed_at) {
        return res.status(400).json({ error: 'Verification session not found or already used. Please request a new code.' });
      }

      if (new Date(record.expires_at) <= new Date()) {
        return res.status(400).json({ error: 'Verification code has expired. Please request a new code.' });
      }

      if (record.attempts >= MAX_OTP_ATTEMPTS) {
        return res.status(429).json({ error: 'Too many incorrect attempts. Please request a new verification code.' });
      }

      const valid = await bcrypt.compare(cleanCode, record.otp_hash);
      if (!valid) {
        await EmailVerificationModel.incrementAttempts(record.id);
        const remaining = Math.max(0, MAX_OTP_ATTEMPTS - (record.attempts + 1));
        return res.status(400).json({
          error:
            remaining > 0
              ? `Incorrect verification code. ${remaining} attempt(s) remaining.`
              : 'Incorrect verification code. Please request a new code.'
        });
      }

      await EmailVerificationModel.markVerified(
        record.id,
        new Date(Date.now() + VERIFIED_TOKEN_TTL_MS)
      );

      const verificationToken = jwt.sign(
        { verificationId: record.id, email: cleanEmail, purpose: 'checkout_email' },
        JWT_SECRET,
        { expiresIn: '20m' }
      );

      return res.json({
        verified: true,
        email: cleanEmail,
        verificationToken
      });
    } catch (err) {
      logServerError('Verify checkout email error:', err);
      return res.status(500).json({ error: 'Failed to verify email code.' });
    }
  },

  async getPaymentConfig(_req, res) {
    const { keyId } = getRazorpayCredentials();
    const configured = isRazorpayConfigured();
    return res.json({
      provider: configured ? 'razorpay' : 'sandbox',
      razorpayConfigured: configured,
      keyId: configured ? keyId : null,
      currency: 'INR'
    });
  },

  async createRazorpayOrder(req, res) {
    if (!isRazorpayConfigured()) {
      return res.status(503).json({
        error: 'Razorpay is not configured yet.'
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

      const pricing = await computeOrderPricing(prisma, items, { deductStock: false });
      const { keyId } = getRazorpayCredentials();
      const rpOrder = await createRazorpayOrder({
        amountInRupees: pricing.totalAmount,
        receipt: `pg_${Date.now()}`,
        notes: {
          customer_email: cleanEmail
        }
      });

      return res.json({
        keyId,
        razorpayOrderId: rpOrder.id,
        amount: pricing.totalAmount,
        amountInPaise: rpOrder.amountInPaise,
        currency: rpOrder.currency || 'INR',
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
      logServerError('Create Razorpay order error:', err);
      return res.status(500).json({ error: 'Unable to initialize Razorpay payment.' });
    }
  },

  async checkout(req, res) {
    const { items, shipping, payment, verificationToken } = req.body;
    const paymentError = validatePaymentDetails(payment);
    if (paymentError) {
      return res.status(400).json({ error: paymentError });
    }

    const cleanEmail = normalizeEmail(shipping.customer_email);

    let decodedVerification;
    try {
      decodedVerification = verifyCheckoutEmailJwt(verificationToken, cleanEmail);
    } catch (err) {
      return res.status(err.statusCode || 403).json({ error: err.message });
    }

    let verifiedRazorpayPayment = null;
    if (payment.method === 'razorpay') {
      if (!isRazorpayConfigured()) {
        return res.status(503).json({
          error: 'Razorpay is not configured on the server.'
        });
      }

      const validSig = verifyRazorpaySignature({
        razorpay_order_id: payment.razorpay_order_id,
        razorpay_payment_id: payment.razorpay_payment_id,
        razorpay_signature: payment.razorpay_signature
      });
      if (!validSig) {
        return res.status(400).json({
          error: 'Razorpay payment signature verification failed.'
        });
      }

      try {
        verifiedRazorpayPayment = await fetchAndCaptureRazorpayPayment(payment.razorpay_payment_id);
        if (verifiedRazorpayPayment.order_id !== payment.razorpay_order_id) {
          return res.status(400).json({
            error: 'Razorpay payment does not match the created order.'
          });
        }
      } catch (err) {
        return res.status(err.statusCode || 402).json({
          error: err.statusCode && err.statusCode < 500 ? err.message : 'Unable to verify Razorpay payment status.'
        });
      }
    }

    const authenticatedCustomerId =
      req.user?.accountType === 'customer' && Number.isInteger(Number(req.user.id))
        ? Number(req.user.id)
        : null;

    try {
      const orderId = await prisma.$transaction(async (tx) => {
        const consumed = await EmailVerificationModel.consumeInTx(
          tx,
          decodedVerification.verificationId,
          cleanEmail
        );
        if (!consumed) {
          throw createHttpError(
            403,
            'Email verification expired or was already used for an order. Please verify your email again.'
          );
        }

        const {
          orderLines,
          subtotal,
          shippingAmount,
          totalAmount
        } = await computeOrderPricing(tx, items, { deductStock: true });

        if (verifiedRazorpayPayment) {
          const expectedPaise = Math.round(totalAmount * 100);
          if (
            Number(verifiedRazorpayPayment.amount) !== expectedPaise ||
            String(verifiedRazorpayPayment.currency || '').toUpperCase() !== 'INR'
          ) {
            throw createHttpError(
              409,
              'Paid Razorpay amount does not match the current order total.'
            );
          }
        }

        const orderNumber = generateOrderNumber();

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
          subtotal,
          shipping_amount: shippingAmount,
          total_amount: totalAmount
        });

        await OrderModel.createItems(tx, createdOrderId, orderLines);

        if (verifiedRazorpayPayment) {
          const rpFields = mapRazorpayPaymentFields(
            verifiedRazorpayPayment,
            payment.razorpay_order_id
          );
          await PaymentModel.create(tx, {
            order_id: createdOrderId,
            ...rpFields,
            amount: totalAmount
          });
        } else {
          // Record sandbox payment transaction (masked — never store full card/CVV!)
          const transactionId = generateTransactionId(payment.method);
          let cardBrand = null;
          let cardLast4 = null;
          let upiId = null;

          if (payment.method === 'card') {
            const digits = String(payment.cardNumber).replace(/\D/g, '');
            cardBrand = detectCardBrand(digits);
            cardLast4 = digits.slice(-4);
          } else if (payment.method === 'upi') {
            upiId = String(payment.upiId).trim();
          } else {
            cardBrand = 'PureGlow Express Wallet';
          }

          const gatewayMeta = {
            gateway: 'pureglow-instant-pay',
            authorized: true,
            authorizedAt: new Date().toISOString()
          };

          await PaymentModel.create(tx, {
            order_id: createdOrderId,
            transaction_id: transactionId,
            payment_method: payment.method,
            card_brand: cardBrand,
            card_last4: cardLast4,
            upi_id: upiId,
            amount: totalAmount,
            gateway_response: gatewayMeta
          });
        }

        return createdOrderId;
      });

      const [createdOrder, createdItems, createdPayment] = await Promise.all([
        OrderModel.findById(orderId),
        OrderModel.findItemsByOrderId(orderId),
        PaymentModel.findPublicByOrderId(orderId)
      ]);

      const fullOrder = {
        ...createdOrder,
        items: createdItems,
        payment: createdPayment
      };

      // Notify admin on WhatsApp automatically (non-blocking — never fails the customer's checkout)
      sendAdminOrderWhatsApp(fullOrder, null, { onlyIfAutoEnabled: true }).catch((err) => {
        logServerError('[WHATSAPP] Admin order notification failed:', err);
      });

      res.status(201).json({
        message: 'Payment authorized and order confirmed!',
        order: fullOrder
      });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      logServerError('Checkout error:', err);
      res.status(500).json({ error: 'Unable to complete checkout. No charge was recorded.' });
    }
  }
};

module.exports = orderController;
