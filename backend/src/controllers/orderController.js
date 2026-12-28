const { prisma } = require('../config/db');
const OrderModel = require('../models/Order');
const PaymentModel = require('../models/Payment');
const ProductModel = require('../models/Product');
const { normalizeEmail } = require('../utils/authHelpers');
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

    const { items, shipping } = req.body;
    const cleanEmail = normalizeEmail(req.user?.email || shipping.customer_email);

    try {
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
    const { items, shipping, payment } = req.body;
    const paymentError = validatePaymentDetails(payment);
    if (paymentError) {
      return res.status(400).json({ error: paymentError });
    }

    const cleanEmail = normalizeEmail(req.user?.email || shipping.customer_email);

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
