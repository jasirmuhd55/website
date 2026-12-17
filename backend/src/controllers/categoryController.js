const CategoryModel = require('../models/Category');
const { slugify } = require('../utils/helpers');

const categoryController = {
  async list(_req, res) {
    try {
      const categories = await CategoryModel.findAllWithCounts();
      res.json({ categories });
    } catch (err) {
      console.error('Error fetching categories:', err);
      res.status(500).json({ error: 'Failed to load categories.' });
    }
  },

  async create(req, res) {
    try {
      const { name, description = '', image_url = '/images/cat-skincare.jpg', sort_order = 10 } = req.body;
      if (!name || !String(name).trim()) {
        return res.status(400).json({ error: 'Category name is required.' });
      }

      const cleanName = String(name).trim();
      const slug = slugify(cleanName);
      const category = await CategoryModel.create({
        name: cleanName,
        slug,
        description,
        image_url,
        sort_order
      });

      res.status(201).json({ category });
    } catch (err) {
      if (err.code === 'P2002') {
        return res.status(409).json({ error: 'A category with that name/slug already exists.' });
      }
      console.error('Error creating category:', err);
      res.status(500).json({ error: 'Failed to create category.' });
    }
  },

  async update(req, res) {
    try {
      const { id } = req.params;
      const { name, description, image_url, sort_order } = req.body;
      const curr = await CategoryModel.findById(id);
      if (!curr) {
        return res.status(404).json({ error: 'Category not found.' });
      }

      const nextName = name !== undefined ? String(name).trim() : curr.name;
      const nextSlug = name !== undefined ? slugify(nextName) : curr.slug;

      const category = await CategoryModel.update(id, {
        name: nextName,
        slug: nextSlug,
        description: description !== undefined ? description : curr.description,
        image_url: image_url !== undefined ? image_url : curr.image_url,
        sort_order: sort_order !== undefined ? Number(sort_order) : curr.sort_order
      });

      res.json({ category });
    } catch (err) {
      console.error('Error updating category:', err);
      res.status(500).json({ error: 'Failed to update category.' });
    }
  }
};

module.exports = categoryController;
