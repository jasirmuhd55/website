const express = require('express');
const { createRateLimiter } = require('../middleware/rateLimit');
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

const trackLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 30,
  message: 'Too many order lookup attempts. Please try again shortly.'
});

// POST /api/orders/email-verification/send — send 6-digit OTP for checkout email privacy
router.post('/email-verification/send', sendOtpLimiter, orderController.sendEmailVerification);

// POST /api/orders/email-verification/verify — verify 6-digit OTP and issue single-use checkout token
router.post('/email-verification/verify', verifyOtpLimiter, orderController.verifyEmailCode);

// POST /api/orders/checkout — atomic MySQL transaction for address + online payment + stock deduction
router.post('/checkout', orderController.checkout);

// GET /api/orders/track?orderNumber=...&email=... — customer order tracking
router.get('/track', trackLimiter, orderController.track);

module.exports = router;
