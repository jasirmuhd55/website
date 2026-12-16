const express = require('express');
const { pool } = require('../config/db');
const { requireAdminAuth } = require('../middleware/auth');
const { slugify } = require('../utils/helpers');

const router = express.Router();

// GET /api/categories — public list with active product counts
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        c.id, c.name, c.slug, c.description, c.image_url, c.sort_order,
        COUNT(CASE WHEN p.is_active = 1 THEN 1 END) AS product_count
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id
      GROUP BY c.id
      ORDER BY c.sort_order ASC, c.id ASC
    `);
    res.json({ categories: rows });
  } catch (err) {
    console.error('Error fetching categories:', err);
    res.status(500).json({ error: 'Failed to load categories.' });
  }
});

// POST /api/categories — admin create
router.post('/', requireAdminAuth, async (req, res) => {
  try {
    const { name, description = '', image_url = '/images/cat-skincare.jpg', sort_order = 10 } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Category name is required.' });
    }
    const cleanName = String(name).trim();
    const slug = slugify(cleanName);

    const [result] = await pool.query(
      'INSERT INTO categories (name, slug, description, image_url, sort_order) VALUES (?, ?, ?, ?, ?)',
      [cleanName, slug, description, image_url, Number(sort_order) || 0]
    );
    const [rows] = await pool.query('SELECT * FROM categories WHERE id = ?', [result.insertId]);
    res.status(201).json({ category: rows[0] });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'A category with that name/slug already exists.' });
    }
    console.error('Error creating category:', err);
    res.status(500).json({ error: 'Failed to create category.' });
  }
});

// PUT /api/categories/:id — admin update
router.put('/:id', requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, image_url, sort_order } = req.body;
    const [existing] = await pool.query('SELECT * FROM categories WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Category not found.' });
    }
    const curr = existing[0];
    const nextName = name !== undefined ? String(name).trim() : curr.name;
    const nextSlug = name !== undefined ? slugify(nextName) : curr.slug;

    await pool.query(
      'UPDATE categories SET name = ?, slug = ?, description = ?, image_url = ?, sort_order = ? WHERE id = ?',
      [
        nextName,
        nextSlug,
        description !== undefined ? description : curr.description,
        image_url !== undefined ? image_url : curr.image_url,
        sort_order !== undefined ? Number(sort_order) : curr.sort_order,
        id
      ]
    );

    const [rows] = await pool.query('SELECT * FROM categories WHERE id = ?', [id]);
    res.json({ category: rows[0] });
  } catch (err) {
    console.error('Error updating category:', err);
    res.status(500).json({ error: 'Failed to update category.' });
  }
});

module.exports = router;
