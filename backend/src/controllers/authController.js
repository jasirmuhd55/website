const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const AdminModel = require('../models/Admin');
const CustomerModel = require('../models/Customer');
const OrderModel = require('../models/Order');
const {
  EMAIL_RE,
  JWT_SECRET,
  normalizeEmail,
  buildAdminUser,
  signAdminToken
} = require('../utils/authHelpers');

function signAccountToken(payload, expiresIn = '7d') {
  return jwt.sign(payload, JWT_SECRET, { expiresIn });
}

const authController = {
  async login(req, res) {
    try {
      const { email, password } = req.body || {};
      const cleanEmail = normalizeEmail(email);

      if (!cleanEmail || !EMAIL_RE.test(cleanEmail) || !password) {
        return res.status(400).json({ error: 'Please enter a valid email address and password.' });
      }

      // 1. Check admins table first; if email matches an admin, verify password against admin record
      const admin = await AdminModel.findByEmail(cleanEmail);
      if (admin) {
        const validAdmin = await bcrypt.compare(String(password), admin.password_hash);
        if (!validAdmin) {
          return res.status(401).json({ error: 'Invalid email or password.' });
        }

        const user = buildAdminUser(admin);
        const token = signAdminToken(admin);
        return res.json({ token, accountType: 'admin', user });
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

      const user = {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone || '',
        role: 'customer',
        accountType: 'customer'
      };
      const token = signAccountToken(user, '7d');
      return res.json({ token, accountType: 'customer', user });
    } catch (err) {
      console.error('Unified login error:', err);
      return res.status(500).json({ error: 'Failed to sign in.' });
    }
  },

  async register(req, res) {
    try {
      const { name, email, phone, password } = req.body || {};
      const cleanName = String(name || '').trim();
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanPhone = phone ? String(phone).trim() : null;
      const rawPassword = String(password || '');

      if (cleanName.length < 2) {
        return res.status(400).json({ error: 'Please enter your full name.' });
      }
      if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      if (rawPassword.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      }

      // Prevent collisions with either existing customers or admin accounts
      const [adminExists, customerExists] = await Promise.all([
        AdminModel.existsByEmail(cleanEmail),
        CustomerModel.existsByEmail(cleanEmail)
      ]);

      if (adminExists || customerExists) {
        return res.status(409).json({
          error: 'An account with this email already exists. Please sign in instead.'
        });
      }

      const passwordHash = await bcrypt.hash(rawPassword, 10);
      const insertId = await CustomerModel.create({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        passwordHash
      });

      const user = {
        id: insertId,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone || '',
        role: 'customer',
        accountType: 'customer'
      };
      const token = signAccountToken(user, '7d');

      return res.status(201).json({
        message: 'Customer account created successfully.',
        token,
        accountType: 'customer',
        user
      });
    } catch (err) {
      if (err.code === 'P2002') {
        return res.status(409).json({
          error: 'An account with this email already exists. Please sign in instead.'
        });
      }
      console.error('Customer registration error:', err);
      return res.status(500).json({ error: 'Failed to create account.' });
    }
  },

  async checkEmail(req, res) {
    try {
      const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
      if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }

      const exists = await CustomerModel.existsByEmail(cleanEmail);
      return res.json({ exists });
    } catch (err) {
      console.error('Check email error:', err);
      return res.status(500).json({ error: 'Failed to verify email.' });
    }
  },

  async getMe(req, res) {
    try {
      const accountType =
        req.user.accountType || (req.user.role === 'customer' ? 'customer' : 'admin');

      if (accountType === 'admin') {
        const admin = await AdminModel.findById(req.user.id);
        if (!admin || (req.user.tokenVersion ?? 0) !== admin.token_version) {
          return res.status(401).json({ error: 'Session is no longer valid.' });
        }
        return res.json({
          accountType: 'admin',
          user: buildAdminUser(admin)
        });
      }

      const customer = await CustomerModel.findById(req.user.id);
      if (!customer) {
        return res.status(401).json({ error: 'Session is no longer valid.' });
      }
      return res.json({
        accountType: 'customer',
        user: {
          id: customer.id,
          name: customer.name,
          email: customer.email,
          phone: customer.phone || '',
          role: 'customer',
          accountType: 'customer'
        }
      });
    } catch (err) {
      console.error('Auth me error:', err);
      return res.status(500).json({ error: 'Failed to verify session.' });
    }
  },

  async getMyOrders(req, res) {
    try {
      const orders = await OrderModel.findByCustomerEmail(req.user.email, 20);
      return res.json({ orders });
    } catch (err) {
      console.error('Customer orders error:', err);
      return res.status(500).json({ error: 'Failed to load order history.' });
    }
  }
};

module.exports = authController;
