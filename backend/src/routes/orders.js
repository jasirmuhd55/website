const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const { validateBody, schemas } = require('../middleware/validate');
const orderController = require('../controllers/orderController');

const router = express.Router();

const checkoutLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 20,
  message: 'Too many checkout attempts. Please wait a few minutes before retrying.'
});

// POST /api/orders/cart/validate — authoritative stock & price check for cart updates
router.post('/cart/validate', validateBody(schemas.cartValidate), orderController.validateCart);

// GET /api/orders/payment-config — active online payment gateway configuration
router.get('/payment-config', orderController.getPaymentConfig);

// POST /api/orders/razorpay/order — create a server-side Razorpay order in INR (login required)
router.post(
  '/razorpay/order',
  checkoutLimiter,
  requireAuth,
  validateBody(schemas.razorpayOrder),
  orderController.createRazorpayOrder
);

// POST /api/orders/checkout — atomic MySQL transaction for address + online payment + stock deduction (login required)
router.post(
  '/checkout',
  checkoutLimiter,
  requireAuth,
  validateBody(schemas.checkout),
  orderController.checkout
);

module.exports = router;
