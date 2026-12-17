const express = require('express');
const adminController = require('../controllers/adminController');

const router = express.Router();

// GET /api/settings/customer-care — public customer care contact info for storefront footer
router.get('/customer-care', adminController.getCustomerCare);

module.exports = router;
