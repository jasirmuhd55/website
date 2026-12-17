const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { prisma } = require('../config/db');
const OrderModel = require('../models/Order');
const PaymentModel = require('../models/Payment');
const ProductModel = require('../models/Product');
const PromoModel = require('../models/Promo');
const EmailVerificationModel = require('../models/EmailVerification');
const { EMAIL_RE, JWT_SECRET, normalizeEmail } = require('../utils/authHelpers');
const { maskEmail, maskPhone, sendCheckoutOtp } = require('../utils/emailService');
const { sendAdminOrderWhatsApp } = require('../utils/whatsappService');
const {
  roundMoney,
  detectCardBrand,
  generateOrderNumber,
  generateTransactionId,
  computeShipping,
  computePromoDiscount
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
 * Validate customer shipping address & online payment payload before transaction.
 */
function validateCheckoutPayload(body) {
  const { items, shipping, payment } = body || {};

  if (!Array.isArray(items) || items.length === 0) {
    return 'Your shopping bag is empty.';
  }

  for (const item of items) {
    if (!item.productId || !Number.isInteger(Number(item.quantity)) || Number(item.quantity) <= 0) {
      return 'Invalid item quantity in cart.';
    }
  }

  const requiredShipping = [
    ['customer_name', 'Full name'],
    ['customer_email', 'Email address'],
    ['customer_phone', 'Phone number'],
    ['address_line1', 'Street address'],
    ['city', 'City'],
    ['state', 'State / Province'],
    ['postal_code', 'Postal / ZIP code']
  ];

  if (!shipping) return 'Shipping address details are required.';
  for (const [key, label] of requiredShipping) {
    if (!shipping[key] || !String(shipping[key]).trim()) {
      return `${label} is required.`;
    }
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(shipping.customer_email).trim())) {
    return 'Please enter a valid email address.';
  }

  if (!payment || !['card', 'upi', 'wallet'].includes(payment.method)) {
    return 'Please choose a valid online payment method.';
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

const orderController = {
  async sendEmailVerification(req, res) {
    try {
      const cleanEmail = normalizeEmail(req.body?.email);
      if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }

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
        ...(delivery.sandboxCode ? { sandboxCode: delivery.sandboxCode } : {})
      });
    } catch (err) {
      console.error('Send checkout verification error:', err);
      return res.status(500).json({ error: err.message || 'Failed to send verification code.' });
    }
  },

  async verifyEmailCode(req, res) {
    try {
      const { verificationId, email, code } = req.body || {};
      const cleanEmail = normalizeEmail(email);
      const cleanCode = String(code || '').trim();

      if (!verificationId || !cleanEmail || !EMAIL_RE.test(cleanEmail)) {
        return res.status(400).json({ error: 'Verification ID and valid email are required.' });
      }
      if (!/^\d{6}$/.test(cleanCode)) {
        return res.status(400).json({ error: 'Please enter the 6-digit verification code.' });
      }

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
      console.error('Verify checkout email error:', err);
      return res.status(500).json({ error: 'Failed to verify email code.' });
    }
  },

  async checkout(req, res) {
    const validationError = validateCheckoutPayload(req.body);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const { items, shipping, payment, promoCode, verificationToken } = req.body;
    const cleanEmail = normalizeEmail(shipping.customer_email);

    if (!verificationToken) {
      return res.status(400).json({
        error: 'Please verify your email address with a verification code before placing your order.'
      });
    }

    let decodedVerification;
    try {
      decodedVerification = jwt.verify(String(verificationToken), JWT_SECRET);
      if (
        decodedVerification.purpose !== 'checkout_email' ||
        decodedVerification.email !== cleanEmail
      ) {
        return res.status(403).json({
          error: 'Email verification does not match this checkout email. Please verify again.'
        });
      }
    } catch (err) {
      return res.status(403).json({
        error: 'Email verification expired or invalid. Please request a new verification code.'
      });
    }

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
        // Merge duplicate productIds in cart if any
        const mergedMap = new Map();
        for (const item of items) {
          const pid = Number(item.productId);
          const qty = parseInt(item.quantity, 10);
          mergedMap.set(pid, (mergedMap.get(pid) || 0) + qty);
        }

        const orderLines = [];
        let subtotal = 0;

        for (const [productId, quantity] of mergedMap.entries()) {
          const product = await ProductModel.findForCheckout(tx, productId);

          if (!product || !product.is_active) {
            throw createHttpError(404, `Product #${productId} is no longer available.`);
          }

          if (product.stock_quantity < quantity) {
            throw createHttpError(
              409,
              `Only ${product.stock_quantity} unit(s) left in stock for "${product.name}".`
            );
          }

          const deducted = await ProductModel.deductStockIfAvailable(tx, product.id, quantity);
          if (!deducted) {
            throw createHttpError(409, `Insufficient stock for "${product.name}".`);
          }

          const unitPrice = roundMoney(product.price);
          const lineTotal = roundMoney(unitPrice * quantity);
          subtotal = roundMoney(subtotal + lineTotal);

          orderLines.push({
            product_id: product.id,
            product_name: product.name,
            product_image: product.image_url,
            unit_price: unitPrice,
            quantity,
            line_total: lineTotal
          });
        }

        // Validate optional promo code server-side
        let appliedPromoCode = null;
        let discountAmount = 0;
        if (promoCode && String(promoCode).trim()) {
          const promoRow = await PromoModel.findByCode(promoCode, tx);
          if (promoRow) {
            discountAmount = computePromoDiscount(subtotal, promoRow);
            if (discountAmount > 0) {
              appliedPromoCode = promoRow.code;
            }
          }
        }

        const afterDiscount = roundMoney(Math.max(0, subtotal - discountAmount));
        const shippingAmount = roundMoney(computeShipping(afterDiscount));
        const totalAmount = roundMoney(afterDiscount + shippingAmount);
        const orderNumber = generateOrderNumber();

        const createdOrderId = await OrderModel.create(tx, {
          order_number: orderNumber,
          customer_name: String(shipping.customer_name).trim(),
          customer_email: String(shipping.customer_email).trim().toLowerCase(),
          customer_phone: String(shipping.customer_phone).trim(),
          address_line1: String(shipping.address_line1).trim(),
          address_line2: shipping.address_line2 ? String(shipping.address_line2).trim() : null,
          city: String(shipping.city).trim(),
          state: String(shipping.state).trim(),
          postal_code: String(shipping.postal_code).trim(),
          country: shipping.country ? String(shipping.country).trim() : 'United States',
          delivery_notes: shipping.delivery_notes ? String(shipping.delivery_notes).trim() : null,
          promo_code: appliedPromoCode,
          subtotal,
          discount_amount: discountAmount,
          shipping_amount: shippingAmount,
          total_amount: totalAmount
        });

        await OrderModel.createItems(tx, createdOrderId, orderLines);

        // Record online payment transaction (masked — never store full card/CVV!)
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
          gateway: process.env.STRIPE_SECRET_KEY ? 'stripe-compatible' : 'pureglow-instant-pay',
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

        return createdOrderId;
      });

      const [createdOrder, createdItems, createdPayment] = await Promise.all([
        OrderModel.findById(orderId),
        OrderModel.findItemsByOrderId(orderId),
        PaymentModel.findByOrderId(orderId)
      ]);

      const fullOrder = {
        ...createdOrder,
        items: createdItems,
        payment: createdPayment
      };

      // Notify admin on WhatsApp (non-blocking — never fails the customer's checkout)
      sendAdminOrderWhatsApp(fullOrder).catch((err) => {
        console.warn('[WHATSAPP] Admin order notification failed:', err.message);
      });

      res.status(201).json({
        message: 'Payment authorized and order confirmed!',
        order: fullOrder
      });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      console.error('Checkout error:', err);
      res.status(500).json({ error: 'Unable to complete checkout. No charge was recorded.' });
    }
  },

  async track(req, res) {
    try {
      const { orderNumber, email } = req.query;
      if (!orderNumber || !email) {
        return res.status(400).json({ error: 'Order number and email address are required.' });
      }

      const order = await OrderModel.findByNumberAndEmail(orderNumber, email);
      if (!order) {
        return res.status(404).json({ error: 'No matching order found for that order number and email.' });
      }

      const [items, payment] = await Promise.all([
        OrderModel.findItemsByOrderId(order.id),
        PaymentModel.findPublicByOrderId(order.id)
      ]);

      res.json({
        order: {
          ...order,
          customer_email: maskEmail(order.customer_email),
          customer_phone: maskPhone(order.customer_phone),
          items,
          payment
        }
      });
    } catch (err) {
      console.error('Order tracking error:', err);
      res.status(500).json({ error: 'Failed to look up order.' });
    }
  }
};

module.exports = orderController;
