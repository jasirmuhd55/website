const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const authController = require('../controllers/authController');

const router = express.Router();

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 20,
  message: 'Too many login attempts. Please try again in a few minutes.'
});

// POST /api/auth/login — unified sign-in (admin or customer)
router.post('/login', loginLimiter, authController.login);

// POST /api/auth/register — create new customer account
router.post('/register', authController.register);

// POST /api/auth/check-email — check whether customer email already exists
router.post('/check-email', authController.checkEmail);

// GET /api/auth/me — get current signed-in user
router.get('/me', requireAuth, authController.getMe);

// GET /api/auth/orders — recent orders matching the signed-in customer's email
router.get('/orders', requireAuth, authController.getMyOrders);

module.exports = router;
