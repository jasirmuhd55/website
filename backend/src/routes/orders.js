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

// POST /api/orders/email-verification/send — send 6-digit OTP for checkout email privacy
router.post('/email-verification/send', sendOtpLimiter, orderController.sendEmailVerification);

// POST /api/orders/email-verification/verify — verify 6-digit OTP and issue single-use checkout token
router.post('/email-verification/verify', verifyOtpLimiter, orderController.verifyEmailCode);

// GET /api/orders/payment-config — active online payment gateway configuration
router.get('/payment-config', orderController.getPaymentConfig);

// POST /api/orders/razorpay/order — create a server-side Razorpay order in INR
router.post('/razorpay/order', orderController.createRazorpayOrder);

// POST /api/orders/checkout — atomic MySQL transaction for address + online payment + stock deduction
router.post('/checkout', orderController.checkout);

module.exports = router;
