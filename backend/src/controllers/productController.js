const path = require('path');
const ProductModel = require('../models/Product');
const {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
  extractCloudinaryPublicId,
  deleteCloudinaryImageByUrl
} = require('../config/cloudinary');
const { hasValidImageMagicBytes } = require('../middleware/upload');
const { slugify } = require('../utils/helpers');
const { logServerError } = require('../utils/safeLogger');

/**
 * Deletes an old Cloudinary image only if no product, category, or order item
 * still references its URL. Never throws.
 */
async function cleanupUnusedCloudinaryImage(imageUrl) {
  try {
    if (!extractCloudinaryPublicId(imageUrl)) {
      return;
    }
    const refCount = await ProductModel.countImageReferences(imageUrl);
    if (refCount > 0) {
      return;
    }
    await deleteCloudinaryImageByUrl(imageUrl);
  } catch (err) {
    logServerError('[CLOUDINARY] Cleanup check failed:', err);
  }
}

const productController = {
  async uploadImage(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No image file provided.' });
      }

      if (!hasValidImageMagicBytes(req.file.buffer)) {
        return res.status(400).json({ error: 'Invalid or corrupted image file.' });
      }

      if (!isCloudinaryConfigured()) {
        return res.status(503).json({
          error: 'Cloud storage is not configured.'
        });
      }

      const ext = path.extname(req.file.originalname || '');
      const baseName = slugify(path.basename(req.file.originalname || 'product', ext));
      const result = await uploadBufferToCloudinary(req.file.buffer, {
        public_id: `${baseName}-${Date.now()}`
      });

      return res.status(201).json({
        image_url: result.secure_url,
        public_id: result.public_id
      });
    } catch (err) {
      logServerError('Cloud image upload error:', err);
      return res.status(500).json({ error: 'Failed to upload image to cloud storage.' });
    }
  },

  async list(req, res) {
    try {
      const query = { ...req.query };
      if (!req.admin) {
        delete query.includeInactive;
      }
      if (query.page !== undefined || query.limit !== undefined) {
        const result = await ProductModel.findPaginated(query);
        return res.json(result);
      }

      const products = await ProductModel.findAll(query);
      return res.json({ products });
    } catch (err) {
      logServerError('Error fetching products:', err);
      res.status(500).json({ error: 'Failed to load products.' });
    }
  },

  async getOne(req, res) {
    try {
      const { idOrSlug } = req.params;
      const product = await ProductModel.findByIdOrSlug(idOrSlug);
      if (!product || (!product.is_active && !req.admin)) {
        return res.status(404).json({ error: 'Product not found.' });
      }
      res.json({ product });
    } catch (err) {
      logServerError('Error fetching product:', err);
      res.status(500).json({ error: 'Failed to fetch product.' });
    }
  },

  async create(req, res) {
    try {
      const {
        category_id,
        name,
        sku,
        short_description = '',
        description = '',
        ingredients = '',
        size_label = '30 ml',
        price,
        compare_at_price = null,
        stock_quantity = 0,
        image_url = '/images/prod-radiant-serum.jpg',
        rating = 4.8,
        review_count = 12,
        is_best_seller = 0,
        is_featured = 0,
        is_active = 1
      } = req.body;

      if (!name || !String(name).trim() || !category_id || price === undefined) {
        return res.status(400).json({ error: 'Name, category, and price are required.' });
      }

      const numericPrice = Number(price);
      const numericStock = Math.max(0, parseInt(stock_quantity, 10) || 0);
      if (Number.isNaN(numericPrice) || numericPrice < 0) {
        return res.status(400).json({ error: 'Price must be a valid non-negative number.' });
      }

      const cleanName = String(name).trim();
      const baseSlug = slugify(cleanName);
      const uniqueSlug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
      const cleanSku = sku && String(sku).trim()
        ? String(sku).trim().toUpperCase()
        : `PG-${Date.now().toString().slice(-6)}`;

      const compareVal = compare_at_price !== null && compare_at_price !== ''
        ? Number(compare_at_price)
        : null;

      const product = await ProductModel.create({
        category_id: Number(category_id),
        name: cleanName,
        slug: uniqueSlug,
        sku: cleanSku,
        short_description,
        description,
        ingredients,
        size_label: size_label || '30 ml',
        price: numericPrice,
        compare_at_price: compareVal,
        stock_quantity: numericStock,
        image_url: image_url || '/images/prod-radiant-serum.jpg',
        rating: Number(rating) || 4.8,
        review_count: Number(review_count) || 12,
        is_best_seller: is_best_seller ? 1 : 0,
        is_featured: is_featured ? 1 : 0,
        is_active: is_active === false || is_active === 0 ? 0 : 1
      });

      res.status(201).json({ product });
    } catch (err) {
      if (err.code === 'P2002') {
        return res.status(409).json({ error: 'Duplicate SKU or product slug.' });
      }
      console.error('Error creating product:', err);
      res.status(500).json({ error: 'Failed to create product.' });
    }
  },

  async update(req, res) {
    try {
      const { id } = req.params;
      const curr = await ProductModel.findById(id);
      if (!curr) {
        return res.status(404).json({ error: 'Product not found.' });
      }

      const body = req.body;
      const nextPrice = body.price !== undefined ? Number(body.price) : curr.price;
      const nextStock = body.stock_quantity !== undefined
        ? Math.max(0, parseInt(body.stock_quantity, 10) || 0)
        : curr.stock_quantity;

      if (Number.isNaN(nextPrice) || nextPrice < 0) {
        return res.status(400).json({ error: 'Price must be a valid non-negative number.' });
      }

      const nextCompare = body.compare_at_price === '' || body.compare_at_price === null
        ? null
        : (body.compare_at_price !== undefined ? Number(body.compare_at_price) : curr.compare_at_price);

      const previousImageUrl = curr.image_url;

      const product = await ProductModel.update(id, {
        category_id: body.category_id !== undefined ? Number(body.category_id) : curr.category_id,
        name: body.name !== undefined ? String(body.name).trim() : curr.name,
        sku: body.sku !== undefined ? String(body.sku).trim().toUpperCase() : curr.sku,
        short_description: body.short_description !== undefined ? body.short_description : curr.short_description,
        description: body.description !== undefined ? body.description : curr.description,
        ingredients: body.ingredients !== undefined ? body.ingredients : curr.ingredients,
        size_label: body.size_label !== undefined ? body.size_label : curr.size_label,
        price: nextPrice,
        compare_at_price: nextCompare,
        stock_quantity: nextStock,
        image_url: body.image_url !== undefined ? body.image_url : curr.image_url,
        rating: body.rating !== undefined ? Number(body.rating) : curr.rating,
        is_best_seller: body.is_best_seller !== undefined ? (body.is_best_seller ? 1 : 0) : curr.is_best_seller,
        is_featured: body.is_featured !== undefined ? (body.is_featured ? 1 : 0) : curr.is_featured,
        is_active: body.is_active !== undefined ? (body.is_active ? 1 : 0) : curr.is_active
      });

      if (previousImageUrl && previousImageUrl !== product.image_url) {
        await cleanupUnusedCloudinaryImage(previousImageUrl);
      }

      res.json({ product });
    } catch (err) {
      if (err.code === 'P2002') {
        return res.status(409).json({ error: 'SKU already belongs to another product.' });
      }
      console.error('Error updating product:', err);
      res.status(500).json({ error: 'Failed to update product.' });
    }
  },

  async updateInventory(req, res) {
    try {
      const { id } = req.params;
      const { price, compare_at_price, stock_quantity, is_active } = req.body;

      const curr = await ProductModel.findById(id);
      if (!curr) {
        return res.status(404).json({ error: 'Product not found.' });
      }

      const nextPrice = price !== undefined ? Number(price) : curr.price;
      const nextStock = stock_quantity !== undefined
        ? Math.max(0, parseInt(stock_quantity, 10) || 0)
        : curr.stock_quantity;
      const nextCompare = compare_at_price !== undefined
        ? (compare_at_price === null || compare_at_price === '' ? null : Number(compare_at_price))
        : curr.compare_at_price;
      const nextActive = is_active !== undefined ? (is_active ? 1 : 0) : curr.is_active;

      if (Number.isNaN(nextPrice) || nextPrice < 0) {
        return res.status(400).json({ error: 'Invalid price.' });
      }

      const product = await ProductModel.updateInventory(id, {
        price: nextPrice,
        compare_at_price: nextCompare,
        stock_quantity: nextStock,
        is_active: nextActive
      });

      res.json({ product });
    } catch (err) {
      console.error('Error updating inventory:', err);
      res.status(500).json({ error: 'Failed to update product inventory.' });
    }
  },

  async remove(req, res) {
    try {
      const { id } = req.params;
      const existingProduct = await ProductModel.findById(id);
      if (!existingProduct) {
        return res.status(404).json({ error: 'Product not found.' });
      }

      const orderRefCount = await ProductModel.countOrderReferences(id);

      if (orderRefCount > 0) {
        await ProductModel.archive(id);
        return res.json({
          archived: true,
          message: 'Product has order history, so it was archived (hidden from storefront).'
        });
      }

      const deleted = await ProductModel.deleteById(id);
      if (!deleted) {
        return res.status(404).json({ error: 'Product not found.' });
      }

      await cleanupUnusedCloudinaryImage(existingProduct.image_url);

      return res.json({ deleted: true, message: 'Product permanently deleted.' });
    } catch (err) {
      console.error('Error deleting product:', err);
      res.status(500).json({ error: 'Failed to delete product.' });
    }
  }
};

module.exports = productController;
