const { prisma } = require('../config/db');

function serializeOrder(order) {
  if (!order) return null;
  return {
    ...order,
    subtotal: Number(order.subtotal),
    shipping_amount: Number(order.shipping_amount),
    total_amount: Number(order.total_amount)
  };
}

function serializeOrderItem(item) {
  const { product, ...rest } = item;
  const resolvedVariant = rest.variant_label || product?.size_label || null;
  return {
    ...rest,
    sku: rest.product_sku || product?.sku || null,
    size_label: resolvedVariant,
    variant_label: resolvedVariant,
    unit_price: Number(rest.unit_price),
    line_total: Number(rest.line_total)
  };
}

function formatAdminOrder(orderRecord) {
  const { payments = [], items = [], ...order } = orderRecord;
  const payment = payments[0] || {};
  return {
    ...serializeOrder(order),
    transaction_id: payment.transaction_id || null,
    payment_method: payment.payment_method || null,
    card_brand: payment.card_brand || null,
    card_last4: payment.card_last4 || null,
    upi_id: payment.upi_id || null,
    paid_at: payment.paid_at || null,
    payment: payment.transaction_id ? payment : null,
    items: items.map(serializeOrderItem)
  };
}

const OrderModel = {
  async create(tx, data) {
    const order = await tx.order.create({
      data: {
        order_number: data.order_number,
        customer_id: data.customer_id ?? null,
        customer_name: data.customer_name,
        customer_email: data.customer_email,
        customer_phone: data.customer_phone,
        address_line1: data.address_line1,
        address_line2: data.address_line2,
        city: data.city,
        state: data.state,
        postal_code: data.postal_code,
        country: data.country,
        delivery_notes: data.delivery_notes,
        subtotal: data.subtotal,
        shipping_amount: data.shipping_amount,
        total_amount: data.total_amount,
        order_status: data.order_status || 'confirmed',
        payment_status: data.payment_status || 'paid',
        razorpay_order_id: data.razorpay_order_id ?? null,
        razorpay_payment_id: data.razorpay_payment_id ?? null
      }
    });
    return order.id;
  },

  async createItems(tx, orderId, orderLines) {
    await tx.orderItem.createMany({
      data: orderLines.map((line) => ({
        order_id: orderId,
        product_id: line.product_id,
        product_name: line.product_name,
        product_sku: line.product_sku || null,
        variant_label: line.variant_label || null,
        product_image: line.product_image,
        unit_price: line.unit_price,
        quantity: line.quantity,
        line_total: line.line_total
      }))
    });
  },

  async findById(id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId)) return null;
    const order = await prisma.order.findUnique({ where: { id: numericId } });
    return serializeOrder(order);
  },

  async findByIdInTx(tx, id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId)) return null;
    const order = await tx.order.findUnique({ where: { id: numericId } });
    return serializeOrder(order);
  },

  async findByNumberAndEmail(orderNumber, email) {
    const order = await prisma.order.findFirst({
      where: {
        order_number: String(orderNumber).trim().toUpperCase(),
        customer_email: String(email).trim().toLowerCase()
      }
    });
    return serializeOrder(order);
  },

  async findItemsByOrderId(orderId, client = prisma) {
    const items = await client.orderItem.findMany({
      where: { order_id: Number(orderId) }
    });
    return items.map(serializeOrderItem);
  },

  async findByCustomer(user, limit = 20) {
    const cleanEmail = String(user?.email || '').trim().toLowerCase();
    const numericId = Number(user?.id);
    const where = Number.isInteger(numericId)
      ? { OR: [{ customer_id: numericId }, { customer_email: cleanEmail }] }
      : { customer_email: cleanEmail };

    const orders = await prisma.order.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: limit,
      include: {
        items: {
          include: {
            product: { select: { sku: true, size_label: true } }
          }
        },
        payments: {
          take: 1,
          select: {
            transaction_id: true,
            payment_method: true,
            card_brand: true,
            card_last4: true,
            upi_id: true,
            status: true,
            paid_at: true
          }
        }
      }
    });
    return orders.map(formatAdminOrder);
  },

  async findByIdForCustomer(orderId, user) {
    const numericOrderId = Number(orderId);
    if (!Number.isInteger(numericOrderId)) return null;
    const order = await prisma.order.findUnique({
      where: { id: numericOrderId },
      include: {
        items: {
          include: {
            product: { select: { sku: true, size_label: true } }
          }
        },
        payments: {
          take: 1,
          select: {
            transaction_id: true,
            payment_method: true,
            card_brand: true,
            card_last4: true,
            upi_id: true,
            status: true,
            paid_at: true
          }
        }
      }
    });
    if (!order) return null;

    const cleanEmail = String(user?.email || '').trim().toLowerCase();
    const matchesOwner =
      (order.customer_id && Number(order.customer_id) === Number(user?.id)) ||
      String(order.customer_email || '').trim().toLowerCase() === cleanEmail;
    if (!matchesOwner) return null;

    return formatAdminOrder(order);
  },

  async getAdminStats() {
    const [total_orders, revenueAgg, active_orders] = await Promise.all([
      prisma.order.count(),
      prisma.order.aggregate({
        where: { order_status: { not: 'cancelled' } },
        _sum: { total_amount: true }
      }),
      prisma.order.count({
        where: { order_status: { in: ['pending', 'confirmed', 'processing'] } }
      })
    ]);

    return {
      total_orders,
      total_revenue: Number(revenueAgg._sum.total_amount || 0),
      active_orders
    };
  },

  async getRecent(limit = 6) {
    const orders = await prisma.order.findMany({
      orderBy: { created_at: 'desc' },
      take: limit,
      select: {
        id: true,
        order_number: true,
        customer_name: true,
        customer_email: true,
        total_amount: true,
        order_status: true,
        payment_status: true,
        created_at: true
      }
    });
    return orders.map((o) => ({ ...o, total_amount: Number(o.total_amount) }));
  },

  async findAllAdminWithItems(statusOrFilters) {
    const filters =
      typeof statusOrFilters === 'string'
        ? { status: statusOrFilters }
        : statusOrFilters || {};
    const status = filters.status;
    const search = String(filters.search || '').trim();

    const where = {};
    if (status && status !== 'all') {
      where.order_status = status;
    }
    if (search) {
      where.OR = [
        { order_number: { contains: search } },
        { customer_name: { contains: search } },
        { customer_email: { contains: search } },
        { customer_phone: { contains: search } }
      ];
    }

    const orders = await prisma.order.findMany({
      where: Object.keys(where).length ? where : undefined,
      orderBy: { created_at: 'desc' },
      include: {
        items: {
          include: {
            product: { select: { sku: true, size_label: true } }
          }
        },
        payments: {
          take: 1,
          select: {
            transaction_id: true,
            payment_method: true,
            card_brand: true,
            card_last4: true,
            upi_id: true,
            status: true,
            paid_at: true
          }
        }
      }
    });

    return orders.map(formatAdminOrder);
  },

  async findAdminDetailById(id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId)) return null;

    const orderRecord = await prisma.order.findUnique({
      where: { id: numericId },
      include: {
        items: {
          include: {
            product: { select: { sku: true, size_label: true } }
          }
        },
        payments: {
          take: 1,
          select: {
            transaction_id: true,
            payment_method: true,
            card_brand: true,
            card_last4: true,
            upi_id: true,
            status: true,
            paid_at: true
          }
        }
      }
    });

    if (!orderRecord) return null;

    const cleanEmail = String(orderRecord.customer_email || '').trim().toLowerCase();
    const [registeredCustomer, orderCount, spendAgg] = await Promise.all([
      prisma.customer.findFirst({
        where: { email: cleanEmail },
        select: { id: true, name: true, email: true, phone: true, created_at: true }
      }),
      prisma.order.count({ where: { customer_email: cleanEmail } }),
      prisma.order.aggregate({
        where: { customer_email: cleanEmail, order_status: { not: 'cancelled' } },
        _sum: { total_amount: true }
      })
    ]);

    return {
      ...formatAdminOrder(orderRecord),
      customer_profile: {
        id: registeredCustomer?.id || null,
        is_registered: Boolean(registeredCustomer),
        name: registeredCustomer?.name || orderRecord.customer_name,
        email: cleanEmail,
        phone: registeredCustomer?.phone || orderRecord.customer_phone,
        registered_at: registeredCustomer?.created_at || null,
        total_orders: orderCount,
        lifetime_spend: Number(spendAgg._sum.total_amount || 0)
      }
    };
  },

  async findAdminOrdersByEmail(email) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const orders = await prisma.order.findMany({
      where: { customer_email: cleanEmail },
      orderBy: { created_at: 'desc' },
      include: {
        items: {
          include: {
            product: { select: { sku: true, size_label: true } }
          }
        },
        payments: {
          take: 1,
          select: {
            transaction_id: true,
            payment_method: true,
            card_brand: true,
            card_last4: true,
            upi_id: true,
            status: true,
            paid_at: true
          }
        }
      }
    });
    return orders.map(formatAdminOrder);
  },

  async updateStatus(tx, id, orderStatus) {
    await tx.order.update({
      where: { id: Number(id) },
      data: { order_status: orderStatus }
    });
  },

  async findByRazorpayOrderIdInTx(tx, razorpayOrderId) {
    if (!razorpayOrderId) return null;
    const order = await tx.order.findUnique({
      where: { razorpay_order_id: String(razorpayOrderId) },
      include: { items: true }
    });
    return order ? { ...serializeOrder(order), items: order.items.map(serializeOrderItem) } : null;
  },

  async markPaidIfPendingInTx(tx, id, razorpayPaymentId) {
    const result = await tx.order.updateMany({
      where: {
        id: Number(id),
        payment_status: 'pending'
      },
      data: {
        order_status: 'confirmed',
        payment_status: 'paid',
        razorpay_payment_id: razorpayPaymentId || null
      }
    });
    return result.count > 0;
  },

  async markCancelledAndRefunded(tx, id) {
    await tx.order.update({
      where: { id: Number(id) },
      data: {
        order_status: 'cancelled',
        payment_status: 'refunded'
      }
    });
  }
};

module.exports = OrderModel;
