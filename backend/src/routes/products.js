const express = require('express');
const { optionalAuth, requireAdminAuth } = require('../middleware/auth');
const { uploadProductImage } = require('../middleware/upload');
const { validateBody, schemas } = require('../middleware/validate');
const productController = require('../controllers/productController');

const router = express.Router();

// POST /api/products/upload — admin image upload
router.post('/upload', requireAdminAuth, uploadProductImage.single('image'), productController.uploadImage);

// GET /api/products — list products (includeInactive only respected for authenticated admins)
router.get('/', optionalAuth, productController.list);

// GET /api/products/:idOrSlug — single product detail
router.get('/:idOrSlug', optionalAuth, productController.getOne);

// POST /api/products — admin create product
router.post('/', requireAdminAuth, validateBody(schemas.productCreate), productController.create);

// PUT /api/products/:id — admin full update (price, quantity, details, status)
router.put('/:id', requireAdminAuth, validateBody(schemas.productUpdate), productController.update);

// PATCH /api/products/:id/inventory — quick inline price/stock update from admin table
router.patch(
  '/:id/inventory',
  requireAdminAuth,
  validateBody(schemas.inventoryPatch),
  productController.updateInventory
);

// DELETE /api/products/:id — admin delete (or soft-deactivate if referenced by past orders)
router.delete('/:id', requireAdminAuth, productController.remove);

module.exports = router;
