const PromoModel = require('../models/Promo');
const { computePromoDiscount } = require('../utils/helpers');

const promoController = {
  async validate(req, res) {
    try {
      const { code, subtotal = 0 } = req.body;
      if (!code || !String(code).trim()) {
        return res.status(400).json({ error: 'Please enter a promo code.' });
      }

      const promo = await PromoModel.findByCode(code);
      if (!promo || !promo.is_active) {
        return res.status(404).json({ error: 'Promo code is invalid or inactive.' });
      }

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
  },

  async list(_req, res) {
    try {
      const promos = await PromoModel.findAll();
      res.json({ promos });
    } catch (err) {
      res.status(500).json({ error: 'Failed to fetch promo codes.' });
    }
  },

  async create(req, res) {
    try {
      const { code, discount_type = 'percent', discount_value, min_order_amount = 0, is_active = 1 } = req.body;
      if (!code || discount_value === undefined) {
        return res.status(400).json({ error: 'Promo code and discount value are required.' });
      }

      const cleanCode = String(code).trim().toUpperCase();
      const promo = await PromoModel.create({
        code: cleanCode,
        discount_type: discount_type === 'fixed' ? 'fixed' : 'percent',
        discount_value: Number(discount_value),
        min_order_amount: Number(min_order_amount) || 0,
        is_active: is_active ? 1 : 0
      });

      res.status(201).json({ promo });
    } catch (err) {
      if (err.code === 'P2002') {
        return res.status(409).json({ error: 'Promo code already exists.' });
      }
      res.status(500).json({ error: 'Failed to create promo code.' });
    }
  },

  async toggleActive(req, res) {
    try {
      const { id } = req.params;
      const { is_active } = req.body;
      const promo = await PromoModel.updateActiveStatus(id, is_active);
      if (!promo) return res.status(404).json({ error: 'Promo code not found.' });
      res.json({ promo });
    } catch (err) {
      res.status(500).json({ error: 'Failed to update promo code.' });
    }
  }
};

module.exports = promoController;
