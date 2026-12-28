const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const { validateBody, schemas } = require('../middleware/validate');
const authController = require('../controllers/authController');

const router = express.Router();

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 20,
  message: 'Too many login attempts. Please try again in a few minutes.'
});

const otpSendLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 8,
  message: 'Too many login code requests. Please try again in a few minutes.'
});

const otpVerifyLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 15,
  message: 'Too many verification attempts. Please request a new code later.'
});

const refreshLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 40,
  message: 'Too many session refresh requests. Please try again later.'
});

// POST /api/auth/login — email & password sign-in (Admin & existing password accounts)
router.post('/login', loginLimiter, validateBody(schemas.login), authController.login);

// POST /api/auth/otp/send — send 6-digit login OTP to customer email via Resend
router.post('/otp/send', otpSendLimiter, validateBody(schemas.otpSend), authController.sendOtp);

// POST /api/auth/otp/verify — verify 6-digit OTP and sign in (auto-creates customer record if new)
router.post('/otp/verify', otpVerifyLimiter, validateBody(schemas.otpVerify), authController.verifyOtp);

// POST /api/auth/refresh — rotate short-lived access cookie using refresh cookie
router.post('/refresh', refreshLimiter, authController.refresh);

// POST /api/auth/logout — clear auth cookies & revoke refresh token
router.post('/logout', authController.logout);

// GET /api/auth/me — get current signed-in user
router.get('/me', requireAuth, authController.getMe);

// PATCH /api/auth/profile — update customer profile & saved delivery address
router.patch(
  '/profile',
  requireAuth,
  validateBody(schemas.customerProfileUpdate),
  authController.updateProfile
);

// GET /api/auth/orders — recent orders matching the signed-in customer
router.get('/orders', requireAuth, authController.getMyOrders);

// GET /api/auth/orders/:id — single order owned by signed-in customer (IDOR-protected)
router.get('/orders/:id', requireAuth, authController.getMyOrderById);

module.exports = router;
