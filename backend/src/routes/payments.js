const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const { validateBody, schemas } = require('../middleware/validate');
const paymentController = require('../controllers/paymentController');

const router = express.Router();

const createOrderLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 20,
  message: 'Too many payment attempts. Please wait a few minutes before retrying.'
});

const verifyLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 30,
  message: 'Too many payment verification requests. Please wait a few minutes.'
});

// POST /api/payments/create-order — compute DB total, create Razorpay order & save PENDING order (login required)
router.post(
  '/create-order',
  createOrderLimiter,
  requireAuth,
  validateBody(schemas.razorpayOrder),
  paymentController.createOrder
);

// POST /api/payments/verify — verify HMAC-SHA256 signature & mark order PAID atomically
router.post(
  '/verify',
  verifyLimiter,
  validateBody(schemas.razorpayVerify),
  paymentController.verifyPayment
);

module.exports = router;
