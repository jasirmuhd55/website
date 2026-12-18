const express = require('express');
const { optionalAuth } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const { validateBody, schemas } = require('../middleware/validate');
const orderController = require('../controllers/orderController');

const router = express.Router();

const sendOtpLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 8,
  message: 'Too many verification code requests. Please try again in a few minutes.'
});

const verifyOtpLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 15,
  message: 'Too many verification attempts. Please request a new code later.'
});

const checkoutLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 20,
  message: 'Too many checkout attempts. Please wait a few minutes before retrying.'
});

// POST /api/orders/cart/validate — authoritative stock & price check for cart updates
router.post('/cart/validate', validateBody(schemas.cartValidate), orderController.validateCart);

// POST /api/orders/email-verification/send — send 6-digit OTP for checkout email privacy
router.post(
  '/email-verification/send',
  sendOtpLimiter,
  validateBody(schemas.emailOnly),
  orderController.sendEmailVerification
);

// POST /api/orders/email-verification/verify — verify 6-digit OTP and issue single-use checkout token
router.post(
  '/email-verification/verify',
  verifyOtpLimiter,
  validateBody(schemas.verifyEmailOtp),
  orderController.verifyEmailCode
);

// GET /api/orders/payment-config — active online payment gateway configuration
router.get('/payment-config', orderController.getPaymentConfig);

// POST /api/orders/razorpay/order — create a server-side Razorpay order in INR
router.post(
  '/razorpay/order',
  checkoutLimiter,
  validateBody(schemas.razorpayOrder),
  orderController.createRazorpayOrder
);

// POST /api/orders/checkout — atomic MySQL transaction for address + online payment + stock deduction
router.post(
  '/checkout',
  checkoutLimiter,
  optionalAuth,
  validateBody(schemas.checkout),
  orderController.checkout
);

module.exports = router;
