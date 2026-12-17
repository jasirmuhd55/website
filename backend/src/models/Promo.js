const { prisma } = require('../config/db');

function serializePromo(promo) {
  if (!promo) return null;
  return {
    ...promo,
    discount_value: Number(promo.discount_value),
    min_order_amount: Number(promo.min_order_amount)
  };
}

const PromoModel = {
  async findByCode(code, client = prisma) {
    const promo = await client.promoCode.findUnique({
      where: { code: String(code).trim().toUpperCase() }
    });
    return serializePromo(promo);
  },

  async findAll() {
    const rows = await prisma.promoCode.findMany({
      orderBy: { id: 'desc' }
    });
    return rows.map(serializePromo);
  },

  async findById(id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId)) return null;
    const promo = await prisma.promoCode.findUnique({ where: { id: numericId } });
    return serializePromo(promo);
  },

  async create({ code, discount_type, discount_value, min_order_amount, is_active }) {
    const promo = await prisma.promoCode.create({
      data: {
        code,
        discount_type,
        discount_value,
        min_order_amount,
        is_active: Boolean(is_active)
      }
    });
    return serializePromo(promo);
  },

  async updateActiveStatus(id, isActive) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId)) return null;
    try {
      const promo = await prisma.promoCode.update({
        where: { id: numericId },
        data: { is_active: Boolean(isActive) }
      });
      return serializePromo(promo);
    } catch (err) {
      if (err.code === 'P2025') return null;
      throw err;
    }
  }
};

module.exports = PromoModel;
