const { prisma } = require('../config/db');

const SORT_MAP = {
  featured: [{ is_best_seller: 'desc' }, { is_featured: 'desc' }, { id: 'asc' }],
  price_asc: { price: 'asc' },
  price_desc: { price: 'desc' },
  rating: [{ rating: 'desc' }, { review_count: 'desc' }],
  newest: [{ created_at: 'desc' }, { id: 'desc' }],
  stock_asc: { stock_quantity: 'asc' }
};

function serializeProduct(row) {
  if (!row) return null;
  const { category, ...rest } = row;
  return {
    ...rest,
    price: Number(rest.price),
    compare_at_price: rest.compare_at_price !== null && rest.compare_at_price !== undefined
      ? Number(rest.compare_at_price)
      : null,
    rating: Number(rest.rating),
    ...(category
      ? {
          category_name: category.name,
          category_slug: category.slug
        }
      : {})
  };
}

function buildProductWhere({ category, search, bestSeller, featured, includeInactive, minPrice, maxPrice }) {
  const where = {};

  if (includeInactive !== '1' && includeInactive !== 'true') {
    where.is_active = true;
  }

  if (category && category !== 'all') {
    const numericCat = Number(category);
    where.category = Number.isInteger(numericCat)
      ? { OR: [{ slug: String(category) }, { id: numericCat }] }
      : { slug: String(category) };
  }

  const priceFilter = {};
  if (minPrice !== undefined && minPrice !== '') {
    const parsedMin = Number(minPrice);
    if (Number.isFinite(parsedMin) && parsedMin >= 0) {
      priceFilter.gte = parsedMin;
    }
  }
  if (maxPrice !== undefined && maxPrice !== '') {
    const parsedMax = Number(maxPrice);
    if (Number.isFinite(parsedMax) && parsedMax >= 0) {
      priceFilter.lte = parsedMax;
    }
  }
  if (Object.keys(priceFilter).length > 0) {
    where.price = priceFilter;
  }

  if (bestSeller === '1' || bestSeller === 'true') {
    where.is_best_seller = true;
  }

  if (featured === '1' || featured === 'true') {
    where.is_featured = true;
  }

  if (search && String(search).trim()) {
    const term = String(search).trim();
    where.OR = [
      { name: { contains: term } },
      { short_description: { contains: term } },
      { sku: { contains: term } },
      { category: { name: { contains: term } } }
    ];
  }

  return where;
}

const ProductModel = {
  async findAll(filters = {}) {
    const { sort = 'featured' } = filters;
    const where = buildProductWhere(filters);

    const rows = await prisma.product.findMany({
      where,
      orderBy: SORT_MAP[sort] || SORT_MAP.featured,
      include: {
        category: {
          select: { name: true, slug: true }
        }
      }
    });

    return rows.map(serializeProduct);
  },

  async findPaginated(filters = {}) {
    const { sort = 'featured', page = 1, limit = 8 } = filters;
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 8));
    const requestedPage = Math.max(1, parseInt(page, 10) || 1);
    const where = buildProductWhere(filters);

    const total = await prisma.product.count({ where });
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));
    const safePage = Math.min(requestedPage, totalPages);

    const rows = await prisma.product.findMany({
      where,
      orderBy: SORT_MAP[sort] || SORT_MAP.featured,
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
      include: {
        category: {
          select: { name: true, slug: true }
        }
      }
    });

    return {
      products: rows.map(serializeProduct),
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages,
        hasPrev: safePage > 1,
        hasNext: safePage < totalPages
      }
    };
  },

  async findByIdOrSlug(idOrSlug) {
    const numericId = Number(idOrSlug);
    const where = Number.isInteger(numericId) && String(numericId) === String(idOrSlug)
      ? { OR: [{ id: numericId }, { slug: String(idOrSlug) }] }
      : { slug: String(idOrSlug) };

    const row = await prisma.product.findFirst({
      where,
      include: {
        category: {
          select: { name: true, slug: true }
        }
      }
    });
    return serializeProduct(row);
  },

  async findById(id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId)) return null;
    const row = await prisma.product.findUnique({ where: { id: numericId } });
    return serializeProduct(row);
  },

  async findByIdWithCategory(id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId)) return null;
    const row = await prisma.product.findUnique({
      where: { id: numericId },
      include: {
        category: {
          select: { name: true, slug: true }
        }
      }
    });
    return serializeProduct(row);
  },

  async findForCheckout(tx, id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId)) return null;
    return tx.product.findUnique({
      where: { id: numericId },
      select: {
        id: true,
        name: true,
        sku: true,
        size_label: true,
        price: true,
        stock_quantity: true,
        image_url: true,
        is_active: true
      }
    });
  },

  async findManyActiveByIds(ids) {
    const numericIds = [...new Set((ids || []).map((id) => Number(id)).filter((n) => Number.isInteger(n) && n > 0))];
    if (!numericIds.length) return [];
    const rows = await prisma.product.findMany({
      where: { id: { in: numericIds } },
      select: {
        id: true,
        name: true,
        sku: true,
        size_label: true,
        price: true,
        stock_quantity: true,
        image_url: true,
        is_active: true
      }
    });
    return rows.map((r) => ({ ...r, price: Number(r.price) }));
  },

  async create(data) {
    const created = await prisma.product.create({
      data: {
        category_id: Number(data.category_id),
        name: data.name,
        slug: data.slug,
        sku: data.sku,
        short_description: data.short_description,
        description: data.description,
        ingredients: data.ingredients,
        size_label: data.size_label,
        price: data.price,
        compare_at_price: data.compare_at_price,
        stock_quantity: data.stock_quantity,
        image_url: data.image_url,
        rating: data.rating,
        review_count: data.review_count,
        is_best_seller: Boolean(data.is_best_seller),
        is_featured: Boolean(data.is_featured),
        is_active: Boolean(data.is_active)
      },
      include: {
        category: {
          select: { name: true, slug: true }
        }
      }
    });
    return serializeProduct(created);
  },

  async update(id, data) {
    const updated = await prisma.product.update({
      where: { id: Number(id) },
      data: {
        category_id: Number(data.category_id),
        name: data.name,
        sku: data.sku,
        short_description: data.short_description,
        description: data.description,
        ingredients: data.ingredients,
        size_label: data.size_label,
        price: data.price,
        compare_at_price: data.compare_at_price,
        stock_quantity: data.stock_quantity,
        image_url: data.image_url,
        rating: data.rating,
        is_best_seller: Boolean(data.is_best_seller),
        is_featured: Boolean(data.is_featured),
        is_active: Boolean(data.is_active)
      },
      include: {
        category: {
          select: { name: true, slug: true }
        }
      }
    });
    return serializeProduct(updated);
  },

  async updateInventory(id, { price, compare_at_price, stock_quantity, is_active }) {
    const updated = await prisma.product.update({
      where: { id: Number(id) },
      data: {
        price,
        compare_at_price,
        stock_quantity,
        is_active: Boolean(is_active)
      },
      include: {
        category: {
          select: { name: true, slug: true }
        }
      }
    });
    return serializeProduct(updated);
  },

  async deductStockIfAvailable(tx, id, quantity) {
    const result = await tx.product.updateMany({
      where: {
        id: Number(id),
        is_active: true,
        stock_quantity: { gte: quantity }
      },
      data: {
        stock_quantity: { decrement: quantity }
      }
    });
    return result.count > 0;
  },

  async restoreStock(tx, id, quantity) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) return;
    await tx.product.updateMany({
      where: { id: numericId },
      data: {
        stock_quantity: { increment: quantity }
      }
    });
  },

  async countOrderReferences(id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId)) return 0;
    return prisma.orderItem.count({
      where: { product_id: numericId }
    });
  },

  async countImageReferences(imageUrl) {
    const url = String(imageUrl || '').trim();
    if (!url) return 0;

    const [productCount, categoryCount, orderItemCount] = await Promise.all([
      prisma.product.count({ where: { image_url: url } }),
      prisma.category.count({ where: { image_url: url } }),
      prisma.orderItem.count({ where: { product_image: url } })
    ]);

    return productCount + categoryCount + orderItemCount;
  },

  async archive(id) {
    await prisma.product.update({
      where: { id: Number(id) },
      data: { is_active: false }
    });
  },

  async deleteById(id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId)) return false;
    try {
      await prisma.product.delete({ where: { id: numericId } });
      return true;
    } catch (err) {
      if (err.code === 'P2025') return false;
      throw err;
    }
  },

  async getAdminStats() {
    const [total_products, active_products, low_stock_count, stockAgg] = await Promise.all([
      prisma.product.count(),
      prisma.product.count({ where: { is_active: true } }),
      prisma.product.count({ where: { is_active: true, stock_quantity: { lte: 10 } } }),
      prisma.product.aggregate({ _sum: { stock_quantity: true } })
    ]);

    return {
      total_products,
      active_products,
      low_stock_count,
      total_units: Number(stockAgg._sum.stock_quantity || 0)
    };
  },

  async getLowStock(limit = 6) {
    const rows = await prisma.product.findMany({
      where: { is_active: true, stock_quantity: { lte: 10 } },
      orderBy: { stock_quantity: 'asc' },
      take: limit,
      select: {
        id: true,
        name: true,
        sku: true,
        price: true,
        stock_quantity: true,
        image_url: true
      }
    });

    return rows.map((r) => ({ ...r, price: Number(r.price) }));
  }
};

module.exports = ProductModel;
