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

const registerLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 10,
  message: 'Too many registration attempts. Please try again in a few minutes.'
});

const refreshLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 40,
  message: 'Too many session refresh requests. Please try again later.'
});

// POST /api/auth/login — unified sign-in (admin or customer) via HttpOnly cookies
router.post('/login', loginLimiter, validateBody(schemas.login), authController.login);

// POST /api/auth/register — create new customer account
router.post('/register', registerLimiter, validateBody(schemas.register), authController.register);

// POST /api/auth/refresh — rotate short-lived access cookie using refresh cookie
router.post('/refresh', refreshLimiter, authController.refresh);

// POST /api/auth/logout — clear auth cookies & revoke refresh token
router.post('/logout', authController.logout);

// GET /api/auth/me — get current signed-in user
router.get('/me', requireAuth, authController.getMe);

// GET /api/auth/orders — recent orders matching the signed-in customer
router.get('/orders', requireAuth, authController.getMyOrders);

// GET /api/auth/orders/:id — single order owned by signed-in customer (IDOR-protected)
router.get('/orders/:id', requireAuth, authController.getMyOrderById);

module.exports = router;
