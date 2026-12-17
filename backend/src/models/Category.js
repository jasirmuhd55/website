const { prisma } = require('../config/db');

const CategoryModel = {
  async findAllWithCounts() {
    const categories = await prisma.category.findMany({
      orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
      include: {
        _count: {
          select: {
            products: {
              where: { is_active: true }
            }
          }
        }
      }
    });

    return categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      image_url: cat.image_url,
      sort_order: cat.sort_order,
      product_count: cat._count.products
    }));
  },

  async findById(id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId)) return null;
    return prisma.category.findUnique({ where: { id: numericId } });
  },

  async create({ name, slug, description, image_url, sort_order }) {
    return prisma.category.create({
      data: {
        name,
        slug,
        description,
        image_url,
        sort_order: Number(sort_order) || 0
      }
    });
  },

  async update(id, { name, slug, description, image_url, sort_order }) {
    return prisma.category.update({
      where: { id: Number(id) },
      data: {
        name,
        slug,
        description,
        image_url,
        sort_order
      }
    });
  }
};

module.exports = CategoryModel;
