const express = require('express');
const { requireAdminAuth } = require('../middleware/auth');
const { validateBody, schemas } = require('../middleware/validate');
const categoryController = require('../controllers/categoryController');

const router = express.Router();

// GET /api/categories — public list with active product counts
router.get('/', categoryController.list);

// POST /api/categories — admin create
router.post('/', requireAdminAuth, validateBody(schemas.categoryCreate), categoryController.create);

// PUT /api/categories/:id — admin update
router.put('/:id', requireAdminAuth, validateBody(schemas.categoryUpdate), categoryController.update);

module.exports = router;
