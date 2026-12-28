const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { prisma } = require('../config/db');
const AdminModel = require('../models/Admin');
const CustomerModel = require('../models/Customer');
const OrderModel = require('../models/Order');
const EmailVerificationModel = require('../models/EmailVerification');
const { maskEmail, sendLoginOtp } = require('../utils/emailService');
const {
  JWT_SECRET,
  REFRESH_COOKIE_NAME,
  normalizeEmail,
  issueAdminSession,
  issueCustomerSession,
  clearAuthCookies
} = require('../utils/authHelpers');
const { logServerError } = require('../utils/safeLogger');

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

function deriveNameFromEmail(email) {
  const local = String(email || '').split('@')[0] || 'Customer';
  const cleaned = local
    .replace(/[._-]+/g, ' ')
    .replace(/\d+/g, '')
    .trim();
  const base = cleaned || local.slice(0, 40) || 'Customer';
  return base
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
    .slice(0, 120);
}

const authController = {
  async login(req, res) {
    try {
      const { email, password } = req.body;
      const cleanEmail = normalizeEmail(email);

      // 1. Check admins table first; if email matches an admin, verify password against admin record
      const admin = await AdminModel.findByEmail(cleanEmail);
      if (admin) {
        const validAdmin = await bcrypt.compare(String(password), admin.password_hash);
        if (!validAdmin) {
          return res.status(401).json({ error: 'Invalid email or password.' });
        }

        const user = issueAdminSession(res, req, admin);
        return res.json({ accountType: 'admin', user });
      }

      // 2. Otherwise check existing customer account
      const customer = await CustomerModel.findByEmail(cleanEmail);
      if (!customer) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const validCustomer = await bcrypt.compare(String(password), customer.password_hash);
      if (!validCustomer) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const user = issueCustomerSession(res, req, customer);
      return res.json({ accountType: 'customer', user });
    } catch (err) {
      logServerError('Unified login error:', err);
      return res.status(500).json({ error: 'Failed to sign in.' });
    }
  },

  async sendOtp(req, res) {
    try {
      const cleanEmail = normalizeEmail(req.body.email);

      // Keep admin accounts on password sign-in only
      const adminExists = await AdminModel.existsByEmail(cleanEmail);
      if (adminExists) {
        return res.status(403).json({
          error: 'Admin accounts must sign in with email and password using "Admin Sign In".'
        });
      }

      const code = String(crypto.randomInt(100000, 1000000));
      const otpHash = await bcrypt.hash(code, 10);
      const expiresAt = new Date(Date.now() + OTP_TTL_MS);

      await EmailVerificationModel.invalidatePendingForEmail(cleanEmail);
      const record = await EmailVerificationModel.create({
        email: cleanEmail,
        otpHash,
        expiresAt
      });

      const delivery = await sendLoginOtp(cleanEmail, code);

      return res.json({
        verificationId: record.id,
        maskedEmail: maskEmail(cleanEmail),
        expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
        deliveryMode: delivery.deliveryMode,
        ...(process.env.NODE_ENV !== 'production' && delivery.sandboxCode
          ? { sandboxCode: delivery.sandboxCode }
          : {})
      });
    } catch (err) {
      logServerError('Send login OTP error:', err);
      return res.status(err.statusCode || 500).json({
        error: err.statusCode && err.statusCode < 500
          ? err.message
          : 'Failed to send login code. Please try again.'
      });
    }
  },

  async verifyOtp(req, res) {
    try {
      const { verificationId, email, code } = req.body;
      const cleanEmail = normalizeEmail(email);
      const cleanCode = String(code).trim();

      const adminExists = await AdminModel.existsByEmail(cleanEmail);
      if (adminExists) {
        return res.status(403).json({
          error: 'Admin accounts must sign in with email and password.'
        });
      }

      const record = await EmailVerificationModel.findLatestByIdAndEmail(verificationId, cleanEmail);
      if (!record || record.consumed_at) {
        return res.status(400).json({
          error: 'Login code session expired or already used. Please request a new code.'
        });
      }

      if (new Date(record.expires_at) <= new Date()) {
        return res.status(400).json({
          error: 'Your login code has expired. Please request a new code.'
        });
      }

      if (record.attempts >= MAX_OTP_ATTEMPTS) {
        return res.status(429).json({
          error: 'Too many incorrect attempts. Please request a new login code.'
        });
      }

      const valid = await bcrypt.compare(cleanCode, record.otp_hash);
      if (!valid) {
        await EmailVerificationModel.incrementAttempts(record.id);
        const remaining = Math.max(0, MAX_OTP_ATTEMPTS - (record.attempts + 1));
        return res.status(400).json({
          error:
            remaining > 0
              ? `Incorrect code. ${remaining} attempt(s) remaining.`
              : 'Incorrect code. Please request a new login code.'
        });
      }

      let isNewCustomer = false;
      const customer = await prisma.$transaction(async (tx) => {
        const consumed = await EmailVerificationModel.consumePendingInTx(tx, record.id, cleanEmail);
        if (!consumed) {
          const err = new Error('Login code was already used or expired. Please request a new code.');
          err.statusCode = 400;
          throw err;
        }

        const existing = await tx.customer.findFirst({
          where: { email: cleanEmail },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            address_line1: true,
            address_line2: true,
            city: true,
            state: true,
            postal_code: true,
            country: true,
            token_version: true
          }
        });

        if (existing) {
          return existing;
        }

        isNewCustomer = true;
        // Passwordless customer accounts get a random unguessable password hash
        const randomHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
        return tx.customer.create({
          data: {
            name: deriveNameFromEmail(cleanEmail),
            email: cleanEmail,
            phone: null,
            password_hash: randomHash
          },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            address_line1: true,
            address_line2: true,
            city: true,
            state: true,
            postal_code: true,
            country: true,
            token_version: true
          }
        });
      });

      const user = issueCustomerSession(res, req, customer);
      return res.json({
        message: 'Signed in successfully.',
        accountType: 'customer',
        isNewCustomer,
        user
      });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      logServerError('Verify login OTP error:', err);
      return res.status(500).json({ error: 'Failed to verify login code.' });
    }
  },

  async refresh(req, res) {
    const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    if (!refreshToken) {
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }

    try {
      const decoded = jwt.verify(refreshToken, JWT_SECRET);
      if (decoded.tokenType !== 'refresh') {
        clearAuthCookies(res, req);
        return res.status(401).json({ error: 'Invalid session token.' });
      }

      if (decoded.accountType === 'admin') {
        const admin = await AdminModel.findById(decoded.id);
        if (!admin || (decoded.tokenVersion ?? 0) !== admin.token_version) {
          clearAuthCookies(res, req);
          return res.status(401).json({ error: 'Session expired. Please sign in again.' });
        }
        const user = issueAdminSession(res, req, admin);
        return res.json({ accountType: 'admin', user });
      }

      if (decoded.accountType === 'customer') {
        const customer = await CustomerModel.findById(decoded.id);
        if (!customer || (decoded.tokenVersion ?? 0) !== customer.token_version) {
          clearAuthCookies(res, req);
          return res.status(401).json({ error: 'Session expired. Please sign in again.' });
        }
        const user = issueCustomerSession(res, req, customer);
        return res.json({ accountType: 'customer', user });
      }

      clearAuthCookies(res, req);
      return res.status(401).json({ error: 'Invalid session.' });
    } catch {
      clearAuthCookies(res, req);
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }
  },

  async logout(req, res) {
    try {
      const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
      if (refreshToken) {
        const decoded = jwt.verify(refreshToken, JWT_SECRET);
        if (decoded?.tokenType === 'refresh' && decoded.accountType === 'customer' && decoded.id) {
          await CustomerModel.incrementTokenVersion(decoded.id).catch(() => {});
        } else if (decoded?.tokenType === 'refresh' && decoded.accountType === 'admin' && decoded.id) {
          await AdminModel.updateCredentials(decoded.id, {}).catch(() => {});
        }
      }
    } catch {
      // Ignore expired/invalid token on logout
    } finally {
      clearAuthCookies(res, req);
    }
    return res.json({ message: 'Signed out successfully.' });
  },

  async getMe(req, res) {
    try {
      return res.json({
        accountType: req.user.accountType,
        user: req.user
      });
    } catch (err) {
      logServerError('Auth me error:', err);
      return res.status(500).json({ error: 'Failed to verify session.' });
    }
  },

  async updateProfile(req, res) {
    try {
      if (req.user?.accountType !== 'customer') {
        return res.status(403).json({ error: 'Customer account required.' });
      }

      const {
        name,
        phone,
        address_line1,
        address_line2,
        city,
        state,
        postal_code,
        country
      } = req.body;

      const updated = await CustomerModel.updateProfile(req.user.id, {
        name: String(name).trim(),
        phone: phone ? String(phone).trim() : null,
        address_line1: address_line1 ? String(address_line1).trim() : null,
        address_line2: address_line2 ? String(address_line2).trim() : null,
        city: city ? String(city).trim() : null,
        state: state ? String(state).trim() : null,
        postal_code: postal_code ? String(postal_code).trim() : null,
        country: country ? String(country).trim() : 'India'
      });

      const user = issueCustomerSession(res, req, updated);
      return res.json({
        message: 'Profile and address updated successfully.',
        accountType: 'customer',
        user
      });
    } catch (err) {
      logServerError('Update customer profile error:', err);
      return res.status(500).json({ error: 'Failed to update profile.' });
    }
  },

  async getMyOrders(req, res) {
    try {
      const orders = await OrderModel.findByCustomer(req.user, 20);
      return res.json({ orders });
    } catch (err) {
      logServerError('Customer orders error:', err);
      return res.status(500).json({ error: 'Failed to load order history.' });
    }
  },

  async getMyOrderById(req, res) {
    try {
      const order = await OrderModel.findByIdForCustomer(req.params.id, req.user);
      if (!order) {
        return res.status(404).json({ error: 'Order not found.' });
      }
      return res.json({ order });
    } catch (err) {
      logServerError('Customer order detail error:', err);
      return res.status(500).json({ error: 'Failed to load order details.' });
    }
  }
};

module.exports = authController;
