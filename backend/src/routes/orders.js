const express = require('express');
const { pool } = require('../config/db');
const {
  roundMoney,
  detectCardBrand,
  generateOrderNumber,
  generateTransactionId,
  computeShipping,
  computePromoDiscount
} = require('../utils/helpers');

const router = express.Router();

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

// POST /api/orders/checkout — atomic MySQL transaction for address + online payment + stock deduction
router.post('/checkout', async (req, res) => {
  const validationError = validateCheckoutPayload(req.body);
  if (validationError) {
    return res.status(400).json({ error: validationError });
  }

  const { items, shipping, payment, promoCode } = req.body;
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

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
      const [rows] = await conn.query(
        'SELECT id, name, price, stock_quantity, image_url, is_active FROM products WHERE id = ? FOR UPDATE',
        [productId]
      );

      if (rows.length === 0 || !rows[0].is_active) {
        await conn.rollback();
        return res.status(404).json({ error: `Product #${productId} is no longer available.` });
      }

      const product = rows[0];
      if (product.stock_quantity < quantity) {
        await conn.rollback();
        return res.status(409).json({
          error: `Only ${product.stock_quantity} unit(s) left in stock for "${product.name}".`
        });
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
      const cleanCode = String(promoCode).trim().toUpperCase();
      const [promoRows] = await conn.query(
        'SELECT * FROM promo_codes WHERE code = ? LIMIT 1',
        [cleanCode]
      );
      if (promoRows.length > 0) {
        discountAmount = computePromoDiscount(subtotal, promoRows[0]);
        if (discountAmount > 0) {
          appliedPromoCode = promoRows[0].code;
        }
      }
    }

    const afterDiscount = roundMoney(Math.max(0, subtotal - discountAmount));
    const shippingAmount = roundMoney(computeShipping(afterDiscount));
    const totalAmount = roundMoney(afterDiscount + shippingAmount);

    // Deduct stock quantities
    for (const line of orderLines) {
      await conn.query(
        'UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?',
        [line.quantity, line.product_id]
      );
    }

    const orderNumber = generateOrderNumber();

    // Insert order with customer & full shipping address
    const [orderResult] = await conn.query(
      `INSERT INTO orders (
        order_number, customer_name, customer_email, customer_phone,
        address_line1, address_line2, city, state, postal_code, country,
        delivery_notes, promo_code, subtotal, discount_amount, shipping_amount,
        total_amount, order_status, payment_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', 'paid')`,
      [
        orderNumber,
        String(shipping.customer_name).trim(),
        String(shipping.customer_email).trim().toLowerCase(),
        String(shipping.customer_phone).trim(),
        String(shipping.address_line1).trim(),
        shipping.address_line2 ? String(shipping.address_line2).trim() : null,
        String(shipping.city).trim(),
        String(shipping.state).trim(),
        String(shipping.postal_code).trim(),
        shipping.country ? String(shipping.country).trim() : 'United States',
        shipping.delivery_notes ? String(shipping.delivery_notes).trim() : null,
        appliedPromoCode,
        subtotal,
        discountAmount,
        shippingAmount,
        totalAmount
      ]
    );

    const orderId = orderResult.insertId;

    // Insert order items
    for (const line of orderLines) {
      await conn.query(
        `INSERT INTO order_items (
          order_id, product_id, product_name, product_image, unit_price, quantity, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          line.product_id,
          line.product_name,
          line.product_image,
          line.unit_price,
          line.quantity,
          line.line_total
        ]
      );
    }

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

    const gatewayMeta = JSON.stringify({
      gateway: process.env.STRIPE_SECRET_KEY ? 'stripe-compatible' : 'pureglow-instant-pay',
      authorized: true,
      authorizedAt: new Date().toISOString()
    });

    await conn.query(
      `INSERT INTO payments (
        order_id, transaction_id, payment_method, card_brand, card_last4, upi_id,
        amount, currency, status, gateway_response
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'USD', 'succeeded', ?)`,
      [orderId, transactionId, payment.method, cardBrand, cardLast4, upiId, totalAmount, gatewayMeta]
    );

    await conn.commit();

    const [createdOrders] = await pool.query('SELECT * FROM orders WHERE id = ?', [orderId]);
    const [createdItems] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [orderId]);
    const [createdPayments] = await pool.query('SELECT * FROM payments WHERE order_id = ?', [orderId]);

    res.status(201).json({
      message: 'Payment authorized and order confirmed!',
      order: {
        ...createdOrders[0],
        items: createdItems,
        payment: createdPayments[0]
      }
    });
  } catch (err) {
    await conn.rollback();
    console.error('Checkout error:', err);
    res.status(500).json({ error: 'Unable to complete checkout. No charge was recorded.' });
  } finally {
    conn.release();
  }
});

// GET /api/orders/track?orderNumber=...&email=... — customer order tracking
router.get('/track', async (req, res) => {
  try {
    const { orderNumber, email } = req.query;
    if (!orderNumber || !email) {
      return res.status(400).json({ error: 'Order number and email address are required.' });
    }

    const [orders] = await pool.query(
      'SELECT * FROM orders WHERE order_number = ? AND LOWER(customer_email) = LOWER(?) LIMIT 1',
      [String(orderNumber).trim().toUpperCase(), String(email).trim()]
    );

    if (orders.length === 0) {
      return res.status(404).json({ error: 'No matching order found for that order number and email.' });
    }

    const order = orders[0];
    const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
    const [payments] = await pool.query(
      'SELECT transaction_id, payment_method, card_brand, card_last4, upi_id, amount, currency, status, paid_at FROM payments WHERE order_id = ?',
      [order.id]
    );

    res.json({
      order: {
        ...order,
        items,
        payment: payments[0] || null
      }
    });
  } catch (err) {
    console.error('Order tracking error:', err);
    res.status(500).json({ error: 'Failed to look up order.' });
  }
});

module.exports = router;
