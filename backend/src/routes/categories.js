const express = require('express');
const { requireAdminAuth } = require('../middleware/auth');
const categoryController = require('../controllers/categoryController');

const router = express.Router();

// GET /api/categories — public list with active product counts
router.get('/', categoryController.list);

// POST /api/categories — admin create
router.post('/', requireAdminAuth, categoryController.create);

// PUT /api/categories/:id — admin update
router.put('/:id', requireAdminAuth, categoryController.update);

module.exports = router;
