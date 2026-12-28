const { prisma } = require('../config/db');

const CustomerModel = {
  async findByEmail(email) {
    return prisma.customer.findFirst({
      where: { email: String(email).trim().toLowerCase() },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        address_line1: true,
        address_line2: true,
        city: true,
        state: true,
        postal_code: true,
        country: true,
        password_hash: true,
        token_version: true
      }
    });
  },

  async findById(id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId)) return null;
    return prisma.customer.findUnique({
      where: { id: numericId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        address_line1: true,
        address_line2: true,
        city: true,
        state: true,
        postal_code: true,
        country: true,
        token_version: true
      }
    });
  },

  async updateProfile(id, data) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId)) return null;
    return prisma.customer.update({
      where: { id: numericId },
      data: {
        name: data.name,
        phone: data.phone ?? null,
        address_line1: data.address_line1 ?? null,
        address_line2: data.address_line2 ?? null,
        city: data.city ?? null,
        state: data.state ?? null,
        postal_code: data.postal_code ?? null,
        country: data.country || 'India'
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        address_line1: true,
        address_line2: true,
        city: true,
        state: true,
        postal_code: true,
        country: true,
        token_version: true
      }
    });
  },

  async incrementTokenVersion(id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId)) return;
    await prisma.customer.update({
      where: { id: numericId },
      data: { token_version: { increment: 1 } }
    });
  },

  async existsByEmail(email) {
    const customer = await prisma.customer.findFirst({
      where: { email: String(email).trim().toLowerCase() },
      select: { id: true }
    });
    return Boolean(customer);
  },

  async create({ name, email, phone, passwordHash }) {
    const customer = await prisma.customer.create({
      data: {
        name,
        email: String(email).trim().toLowerCase(),
        phone,
        password_hash: passwordHash
      }
    });
    return customer.id;
  },

  async findAllAdminCustomers(search = '') {
    const [registeredCustomers, allOrders] = await Promise.all([
      prisma.customer.findMany({
        orderBy: { created_at: 'desc' },
        select: { id: true, name: true, email: true, phone: true, created_at: true }
      }),
      prisma.order.findMany({
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          customer_name: true,
          customer_email: true,
          customer_phone: true,
          address_line1: true,
          address_line2: true,
          city: true,
          state: true,
          postal_code: true,
          country: true,
          total_amount: true,
          order_status: true,
          created_at: true
        }
      })
    ]);

    const directory = new Map();

    for (const cust of registeredCustomers) {
      const email = String(cust.email).trim().toLowerCase();
      directory.set(email, {
        customer_id: cust.id,
        is_registered: true,
        name: cust.name,
        email,
        phone: cust.phone || '',
        latest_address: null,
        order_count: 0,
        total_spent: 0,
        last_order_at: null,
        created_at: cust.created_at
      });
    }

    for (const ord of allOrders) {
      const email = String(ord.customer_email || '').trim().toLowerCase();
      if (!email) continue;

      const formattedAddress = [
        ord.address_line1,
        ord.address_line2,
        `${ord.city}, ${ord.state} ${ord.postal_code}`,
        ord.country
      ]
        .filter(Boolean)
        .join(', ');

      let entry = directory.get(email);
      if (!entry) {
        entry = {
          customer_id: null,
          is_registered: false,
          name: ord.customer_name,
          email,
          phone: ord.customer_phone || '',
          latest_address: formattedAddress,
          order_count: 0,
          total_spent: 0,
          last_order_at: ord.created_at,
          created_at: ord.created_at
        };
        directory.set(email, entry);
      } else if (!entry.latest_address) {
        entry.latest_address = formattedAddress;
        if (!entry.phone && ord.customer_phone) {
          entry.phone = ord.customer_phone;
        }
      }

      entry.order_count += 1;
      if (ord.order_status !== 'cancelled') {
        entry.total_spent = Number((entry.total_spent + Number(ord.total_amount)).toFixed(2));
      }
      if (!entry.last_order_at || new Date(ord.created_at) > new Date(entry.last_order_at)) {
        entry.last_order_at = ord.created_at;
      }
    }

    const q = String(search || '').trim().toLowerCase();
    let list = Array.from(directory.values());
    if (q) {
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      const tA = new Date(a.last_order_at || a.created_at).getTime();
      const tB = new Date(b.last_order_at || b.created_at).getTime();
      return tB - tA;
    });

    return list;
  }
};

module.exports = CustomerModel;
