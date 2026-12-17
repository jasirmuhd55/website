const express = require('express');
const { requireAdminAuth } = require('../middleware/auth');
const { uploadProductImage } = require('../middleware/upload');
const productController = require('../controllers/productController');

const router = express.Router();

// POST /api/products/upload — admin image upload
router.post('/upload', requireAdminAuth, uploadProductImage.single('image'), productController.uploadImage);

// GET /api/products — list products (supports category, search, bestSeller, featured, includeInactive, sort)
router.get('/', productController.list);

// GET /api/products/:idOrSlug — single product detail
router.get('/:idOrSlug', productController.getOne);

// POST /api/products — admin create product
router.post('/', requireAdminAuth, productController.create);

// PUT /api/products/:id — admin full update (price, quantity, details, status)
router.put('/:id', requireAdminAuth, productController.update);

// PATCH /api/products/:id/inventory — quick inline price/stock update from admin table
router.patch('/:id/inventory', requireAdminAuth, productController.updateInventory);

// DELETE /api/products/:id — admin delete (or soft-deactivate if referenced by past orders)
router.delete('/:id', requireAdminAuth, productController.remove);

module.exports = router;
