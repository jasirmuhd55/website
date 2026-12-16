const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { requireAuth, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signAccountToken(payload, expiresIn = '7d') {
  return jwt.sign(payload, JWT_SECRET, { expiresIn });
}

// POST /api/auth/login — unified sign-in (checks admin credentials first, then customer account)
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!cleanEmail || !EMAIL_RE.test(cleanEmail) || !password) {
      return res.status(400).json({ error: 'Please enter a valid email address and password.' });
    }

    // 1. Check admins table first; if email matches an admin, verify password against admin record
    const [adminRows] = await pool.query(
      'SELECT id, name, email, password_hash, role FROM admins WHERE LOWER(email) = ? LIMIT 1',
      [cleanEmail]
    );

    if (adminRows.length > 0) {
      const admin = adminRows[0];
      const validAdmin = await bcrypt.compare(String(password), admin.password_hash);
      if (!validAdmin) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const user = {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        accountType: 'admin'
      };
      const token = signAccountToken(user, '12h');
      return res.json({ token, accountType: 'admin', user });
    }

    // 2. Otherwise check existing customer account
    const [customerRows] = await pool.query(
      'SELECT id, name, email, phone, password_hash FROM customers WHERE LOWER(email) = ? LIMIT 1',
      [cleanEmail]
    );

    if (customerRows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const customer = customerRows[0];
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
});

// POST /api/auth/register — create new customer account (verifies email does not exist)
router.post('/register', async (req, res) => {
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
    const [existingAdmin] = await pool.query(
      'SELECT id FROM admins WHERE LOWER(email) = ? LIMIT 1',
      [cleanEmail]
    );
    const [existingCustomer] = await pool.query(
      'SELECT id FROM customers WHERE LOWER(email) = ? LIMIT 1',
      [cleanEmail]
    );

    if (existingAdmin.length > 0 || existingCustomer.length > 0) {
      return res.status(409).json({
        error: 'An account with this email already exists. Please sign in instead.'
      });
    }

    const passwordHash = await bcrypt.hash(rawPassword, 10);
    const [result] = await pool.query(
      'INSERT INTO customers (name, email, phone, password_hash) VALUES (?, ?, ?, ?)',
      [cleanName, cleanEmail, cleanPhone, passwordHash]
    );

    const user = {
      id: result.insertId,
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
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'An account with this email already exists. Please sign in instead.'
      });
    }
    console.error('Customer registration error:', err);
    return res.status(500).json({ error: 'Failed to create account.' });
  }
});

// POST /api/auth/check-email — checks whether a customer email already exists (never leaks admin emails)
router.post('/check-email', async (req, res) => {
  try {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const [customerRows] = await pool.query(
      'SELECT id FROM customers WHERE LOWER(email) = ? LIMIT 1',
      [cleanEmail]
    );

    return res.json({ exists: customerRows.length > 0 });
  } catch (err) {
    console.error('Check email error:', err);
    return res.status(500).json({ error: 'Failed to verify email.' });
  }
});

// GET /api/auth/me — get current signed-in user (customer or admin)
router.get('/me', requireAuth, async (req, res) => {
  try {
    const accountType =
      req.user.accountType || (req.user.role === 'customer' ? 'customer' : 'admin');

    if (accountType === 'admin') {
      const [rows] = await pool.query(
        'SELECT id, name, email, role FROM admins WHERE id = ? LIMIT 1',
        [req.user.id]
      );
      if (rows.length === 0) {
        return res.status(401).json({ error: 'Session is no longer valid.' });
      }
      const admin = rows[0];
      return res.json({
        accountType: 'admin',
        user: { ...admin, accountType: 'admin' }
      });
    }

    const [rows] = await pool.query(
      'SELECT id, name, email, phone FROM customers WHERE id = ? LIMIT 1',
      [req.user.id]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Session is no longer valid.' });
    }
    const customer = rows[0];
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
});

// GET /api/auth/orders — recent orders matching the signed-in customer's email
router.get('/orders', requireAuth, async (req, res) => {
  try {
    const [orders] = await pool.query(
      `SELECT id, order_number, total_amount, order_status, payment_status, created_at
       FROM orders
       WHERE LOWER(customer_email) = LOWER(?)
       ORDER BY created_at DESC
       LIMIT 20`,
      [req.user.email]
    );
    return res.json({ orders });
  } catch (err) {
    console.error('Customer orders error:', err);
    return res.status(500).json({ error: 'Failed to load order history.' });
  }
});

module.exports = router;
