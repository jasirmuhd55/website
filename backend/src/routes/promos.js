const express = require('express');
const { pool } = require('../config/db');
const { requireAdminAuth } = require('../middleware/auth');
const { computePromoDiscount } = require('../utils/helpers');

const router = express.Router();

// POST /api/promos/validate — customer cart promo validation
router.post('/validate', async (req, res) => {
  try {
    const { code, subtotal = 0 } = req.body;
    if (!code || !String(code).trim()) {
      return res.status(400).json({ error: 'Please enter a promo code.' });
    }
    const cleanCode = String(code).trim().toUpperCase();
    const [rows] = await pool.query(
      'SELECT * FROM promo_codes WHERE code = ? LIMIT 1',
      [cleanCode]
    );

    if (rows.length === 0 || !rows[0].is_active) {
      return res.status(404).json({ error: 'Promo code is invalid or inactive.' });
    }

    const promo = rows[0];
    if (promo.expires_at && new Date(promo.expires_at) < new Date()) {
      return res.status(400).json({ error: 'This promo code has expired.' });
    }

    const numericSubtotal = Number(subtotal) || 0;
    if (numericSubtotal < Number(promo.min_order_amount || 0)) {
      return res.status(400).json({
        error: `Minimum order of $${Number(promo.min_order_amount).toFixed(2)} required for ${promo.code}.`
      });
    }

    const discount = computePromoDiscount(numericSubtotal, promo);
    res.json({
      promo: {
        code: promo.code,
        discount_type: promo.discount_type,
        discount_value: Number(promo.discount_value),
        min_order_amount: Number(promo.min_order_amount),
        discount_amount: discount
      }
    });
  } catch (err) {
    console.error('Error validating promo:', err);
    res.status(500).json({ error: 'Failed to validate promo code.' });
  }
});

// GET /api/promos — admin list all promo codes
router.get('/', requireAdminAuth, async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM promo_codes ORDER BY id DESC');
    res.json({ promos: rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch promo codes.' });
  }
});

// POST /api/promos — admin create promo code
router.post('/', requireAdminAuth, async (req, res) => {
  try {
    const { code, discount_type = 'percent', discount_value, min_order_amount = 0, is_active = 1 } = req.body;
    if (!code || discount_value === undefined) {
      return res.status(400).json({ error: 'Promo code and discount value are required.' });
    }
    const cleanCode = String(code).trim().toUpperCase();
    const [result] = await pool.query(
      'INSERT INTO promo_codes (code, discount_type, discount_value, min_order_amount, is_active) VALUES (?, ?, ?, ?, ?)',
      [cleanCode, discount_type === 'fixed' ? 'fixed' : 'percent', Number(discount_value), Number(min_order_amount) || 0, is_active ? 1 : 0]
    );
    const [rows] = await pool.query('SELECT * FROM promo_codes WHERE id = ?', [result.insertId]);
    res.status(201).json({ promo: rows[0] });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Promo code already exists.' });
    }
    res.status(500).json({ error: 'Failed to create promo code.' });
  }
});

// PATCH /api/promos/:id — admin toggle active status
router.patch('/:id', requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { is_active } = req.body;
    await pool.query('UPDATE promo_codes SET is_active = ? WHERE id = ?', [is_active ? 1 : 0, id]);
    const [rows] = await pool.query('SELECT * FROM promo_codes WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Promo code not found.' });
    res.json({ promo: rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update promo code.' });
  }
});

module.exports = router;
