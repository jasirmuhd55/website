const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const AdminModel = require('../models/Admin');
const CustomerModel = require('../models/Customer');
const OrderModel = require('../models/Order');
const {
  JWT_SECRET,
  REFRESH_COOKIE_NAME,
  normalizeEmail,
  issueAdminSession,
  issueCustomerSession,
  clearAuthCookies
} = require('../utils/authHelpers');
const { logServerError } = require('../utils/safeLogger');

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

  async register(req, res) {
    try {
      const { name, email, phone, password } = req.body;
      const cleanName = String(name).trim();
      const cleanEmail = normalizeEmail(email);
      const cleanPhone = phone ? String(phone).trim() : null;
      const rawPassword = String(password);

      // Prevent collisions with either existing customers or admin accounts
      const [adminExists, customerExists] = await Promise.all([
        AdminModel.existsByEmail(cleanEmail),
        CustomerModel.existsByEmail(cleanEmail)
      ]);

      if (adminExists || customerExists) {
        return res.status(409).json({
          error: 'Unable to create account with the provided details. Please sign in or try another email.'
        });
      }

      const passwordHash = await bcrypt.hash(rawPassword, 10);
      const insertId = await CustomerModel.create({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        passwordHash
      });

      const createdCustomer = await CustomerModel.findById(insertId);
      const user = issueCustomerSession(res, req, createdCustomer);

      return res.status(201).json({
        message: 'Customer account created successfully.',
        accountType: 'customer',
        user
      });
    } catch (err) {
      if (err.code === 'P2002') {
        return res.status(409).json({
          error: 'Unable to create account with the provided details. Please sign in or try another email.'
        });
      }
      logServerError('Customer registration error:', err);
      return res.status(500).json({ error: 'Failed to create account.' });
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
