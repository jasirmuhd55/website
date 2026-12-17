const express = require('express');
const { requireAdminAuth } = require('../middleware/auth');
const promoController = require('../controllers/promoController');

const router = express.Router();

// POST /api/promos/validate — customer cart promo validation
router.post('/validate', promoController.validate);

// GET /api/promos — admin list all promo codes
router.get('/', requireAdminAuth, promoController.list);

// POST /api/promos — admin create promo code
router.post('/', requireAdminAuth, promoController.create);

// PATCH /api/promos/:id — admin toggle active status
router.patch('/:id', requireAdminAuth, promoController.toggleActive);

module.exports = router;
