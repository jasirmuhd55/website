const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { pool } = require('../config/db');
const { requireAdminAuth } = require('../middleware/auth');
const { slugify } = require('../utils/helpers');

const router = express.Router();

const uploadDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
    const base = slugify(path.basename(file.originalname || 'product', ext));
    cb(null, `${base}-${Date.now()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (allowed.includes(file.mimetype)) return cb(null, true);
    return cb(new Error('Only JPG, PNG, WEBP, and GIF images are allowed.'));
  }
});

// POST /api/products/upload — admin image upload
router.post('/upload', requireAdminAuth, upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No image file provided.' });
  }
  return res.status(201).json({ image_url: `/uploads/${req.file.filename}` });
});

// GET /api/products — list products (supports category, search, bestSeller, featured, includeInactive, sort)
router.get('/', async (req, res) => {
  try {
    const {
      category,
      search,
      bestSeller,
      featured,
      includeInactive,
      sort = 'featured'
    } = req.query;

    const conditions = [];
    const params = [];

    if (includeInactive !== '1' && includeInactive !== 'true') {
      conditions.push('p.is_active = 1');
    }

    if (category && category !== 'all') {
      conditions.push('(c.slug = ? OR c.id = ?)');
      params.push(category, category);
    }

    if (bestSeller === '1' || bestSeller === 'true') {
      conditions.push('p.is_best_seller = 1');
    }

    if (featured === '1' || featured === 'true') {
      conditions.push('p.is_featured = 1');
    }

    if (search && String(search).trim()) {
      const term = `%${String(search).trim()}%`;
      conditions.push('(p.name LIKE ? OR p.short_description LIKE ? OR p.sku LIKE ? OR c.name LIKE ?)');
      params.push(term, term, term, term);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const sortMap = {
      featured: 'p.is_best_seller DESC, p.is_featured DESC, p.id ASC',
      price_asc: 'p.price ASC',
      price_desc: 'p.price DESC',
      rating: 'p.rating DESC, p.review_count DESC',
      newest: 'p.created_at DESC, p.id DESC',
      stock_asc: 'p.stock_quantity ASC'
    };
    const orderBy = sortMap[sort] || sortMap.featured;

    const [rows] = await pool.query(
      `SELECT
        p.*,
        c.name AS category_name,
        c.slug AS category_slug
      FROM products p
      INNER JOIN categories c ON p.category_id = c.id
      ${whereSql}
      ORDER BY ${orderBy}`,
      params
    );

    res.json({ products: rows });
  } catch (err) {
    console.error('Error fetching products:', err);
    res.status(500).json({ error: 'Failed to load products.' });
  }
});

// GET /api/products/:idOrSlug — single product detail
router.get('/:idOrSlug', async (req, res) => {
  try {
    const { idOrSlug } = req.params;
    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       INNER JOIN categories c ON p.category_id = c.id
       WHERE p.id = ? OR p.slug = ?
       LIMIT 1`,
      [idOrSlug, idOrSlug]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    res.json({ product: rows[0] });
  } catch (err) {
    console.error('Error fetching product:', err);
    res.status(500).json({ error: 'Failed to fetch product.' });
  }
});

// POST /api/products — admin create product
router.post('/', requireAdminAuth, async (req, res) => {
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

    const [result] = await pool.query(
      `INSERT INTO products (
        category_id, name, slug, sku, short_description, description, ingredients,
        size_label, price, compare_at_price, stock_quantity, image_url,
        rating, review_count, is_best_seller, is_featured, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(category_id),
        cleanName,
        uniqueSlug,
        cleanSku,
        short_description,
        description,
        ingredients,
        size_label || '30 ml',
        numericPrice,
        compareVal,
        numericStock,
        image_url || '/images/prod-radiant-serum.jpg',
        Number(rating) || 4.8,
        Number(review_count) || 12,
        is_best_seller ? 1 : 0,
        is_featured ? 1 : 0,
        is_active === false || is_active === 0 ? 0 : 1
      ]
    );

    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p INNER JOIN categories c ON p.category_id = c.id
       WHERE p.id = ?`,
      [result.insertId]
    );
    res.status(201).json({ product: rows[0] });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Duplicate SKU or product slug.' });
    }
    console.error('Error creating product:', err);
    res.status(500).json({ error: 'Failed to create product.' });
  }
});

// PUT /api/products/:id — admin full update (price, quantity, details, status)
router.put('/:id', requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const [existingRows] = await pool.query('SELECT * FROM products WHERE id = ?', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    const curr = existingRows[0];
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

    await pool.query(
      `UPDATE products SET
        category_id = ?, name = ?, sku = ?, short_description = ?, description = ?,
        ingredients = ?, size_label = ?, price = ?, compare_at_price = ?,
        stock_quantity = ?, image_url = ?, rating = ?, is_best_seller = ?,
        is_featured = ?, is_active = ?
       WHERE id = ?`,
      [
        body.category_id !== undefined ? Number(body.category_id) : curr.category_id,
        body.name !== undefined ? String(body.name).trim() : curr.name,
        body.sku !== undefined ? String(body.sku).trim().toUpperCase() : curr.sku,
        body.short_description !== undefined ? body.short_description : curr.short_description,
        body.description !== undefined ? body.description : curr.description,
        body.ingredients !== undefined ? body.ingredients : curr.ingredients,
        body.size_label !== undefined ? body.size_label : curr.size_label,
        nextPrice,
        nextCompare,
        nextStock,
        body.image_url !== undefined ? body.image_url : curr.image_url,
        body.rating !== undefined ? Number(body.rating) : curr.rating,
        body.is_best_seller !== undefined ? (body.is_best_seller ? 1 : 0) : curr.is_best_seller,
        body.is_featured !== undefined ? (body.is_featured ? 1 : 0) : curr.is_featured,
        body.is_active !== undefined ? (body.is_active ? 1 : 0) : curr.is_active,
        id
      ]
    );

    const [updated] = await pool.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p INNER JOIN categories c ON p.category_id = c.id
       WHERE p.id = ?`,
      [id]
    );
    res.json({ product: updated[0] });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'SKU already belongs to another product.' });
    }
    console.error('Error updating product:', err);
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

// PATCH /api/products/:id/inventory — quick inline price/stock update from admin table
router.patch('/:id/inventory', requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { price, compare_at_price, stock_quantity, is_active } = req.body;

    const [existing] = await pool.query('SELECT * FROM products WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    const curr = existing[0];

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

    await pool.query(
      'UPDATE products SET price = ?, compare_at_price = ?, stock_quantity = ?, is_active = ? WHERE id = ?',
      [nextPrice, nextCompare, nextStock, nextActive, id]
    );

    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p INNER JOIN categories c ON p.category_id = c.id
       WHERE p.id = ?`,
      [id]
    );
    res.json({ product: rows[0] });
  } catch (err) {
    console.error('Error updating inventory:', err);
    res.status(500).json({ error: 'Failed to update product inventory.' });
  }
});

// DELETE /api/products/:id — admin delete (or soft-deactivate if referenced by past orders)
router.delete('/:id', requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const [orderRefs] = await pool.query(
      'SELECT COUNT(*) AS cnt FROM order_items WHERE product_id = ?',
      [id]
    );

    if (orderRefs[0].cnt > 0) {
      await pool.query('UPDATE products SET is_active = 0 WHERE id = ?', [id]);
      return res.json({
        archived: true,
        message: 'Product has order history, so it was archived (hidden from storefront).'
      });
    }

    const [result] = await pool.query('DELETE FROM products WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    return res.json({ deleted: true, message: 'Product permanently deleted.' });
  } catch (err) {
    console.error('Error deleting product:', err);
    res.status(500).json({ error: 'Failed to delete product.' });
  }
});

module.exports = router;
