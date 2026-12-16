const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { requireAdminAuth, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// POST /api/admin/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const [rows] = await pool.query(
      'SELECT id, name, email, password_hash, role FROM admins WHERE LOWER(email) = LOWER(?) LIMIT 1',
      [String(email).trim()]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid admin email or password.' });
    }

    const admin = rows[0];
    const valid = await bcrypt.compare(password, admin.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid admin email or password.' });
    }

    const token = jwt.sign(
      { id: admin.id, email: admin.email, name: admin.name, role: admin.role, accountType: 'admin' },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    res.json({
      token,
      accountType: 'admin',
      admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role, accountType: 'admin' }
    });
  } catch (err) {
    console.error('Admin login error:', err);
    res.status(500).json({ error: 'Failed to sign in.' });
  }
});

// GET /api/admin/me
router.get('/me', requireAdminAuth, (req, res) => {
  res.json({ admin: req.admin });
});

// GET /api/admin/dashboard — summary KPIs for admin panel
router.get('/dashboard', requireAdminAuth, async (_req, res) => {
  try {
    const [[orderStats]] = await pool.query(`
      SELECT
        COUNT(*) AS total_orders,
        COALESCE(SUM(CASE WHEN order_status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS total_revenue,
        COUNT(CASE WHEN order_status IN ('pending', 'confirmed', 'processing') THEN 1 END) AS active_orders
      FROM orders
    `);

    const [[productStats]] = await pool.query(`
      SELECT
        COUNT(*) AS total_products,
        COUNT(CASE WHEN is_active = 1 THEN 1 END) AS active_products,
        COUNT(CASE WHEN is_active = 1 AND stock_quantity <= 10 THEN 1 END) AS low_stock_count,
        COALESCE(SUM(stock_quantity), 0) AS total_units
      FROM products
    `);

    const [lowStockProducts] = await pool.query(`
      SELECT id, name, sku, price, stock_quantity, image_url
      FROM products
      WHERE is_active = 1 AND stock_quantity <= 10
      ORDER BY stock_quantity ASC
      LIMIT 6
    `);

    const [recentOrders] = await pool.query(`
      SELECT id, order_number, customer_name, customer_email, total_amount, order_status, payment_status, created_at
      FROM orders
      ORDER BY created_at DESC
      LIMIT 6
    `);

    res.json({
      stats: {
        total_orders: Number(orderStats.total_orders),
        total_revenue: Number(orderStats.total_revenue),
        active_orders: Number(orderStats.active_orders),
        total_products: Number(productStats.total_products),
        active_products: Number(productStats.active_products),
        low_stock_count: Number(productStats.low_stock_count),
        total_units: Number(productStats.total_units)
      },
      lowStockProducts,
      recentOrders
    });
  } catch (err) {
    console.error('Admin dashboard error:', err);
    res.status(500).json({ error: 'Failed to load dashboard metrics.' });
  }
});

// GET /api/admin/orders — full orders list with items & payments
router.get('/orders', requireAdminAuth, async (req, res) => {
  try {
    const { status } = req.query;
    const whereSql = status && status !== 'all' ? 'WHERE o.order_status = ?' : '';
    const params = status && status !== 'all' ? [status] : [];

    const [orders] = await pool.query(
      `SELECT o.*, p.transaction_id, p.payment_method, p.card_brand, p.card_last4, p.upi_id
       FROM orders o
       LEFT JOIN payments p ON p.order_id = o.id
       ${whereSql}
       ORDER BY o.created_at DESC`,
      params
    );

    if (orders.length === 0) {
      return res.json({ orders: [] });
    }

    const orderIds = orders.map((o) => o.id);
    const [items] = await pool.query(
      `SELECT * FROM order_items WHERE order_id IN (${orderIds.map(() => '?').join(',')})`,
      orderIds
    );

    const itemsByOrder = new Map();
    for (const item of items) {
      if (!itemsByOrder.has(item.order_id)) itemsByOrder.set(item.order_id, []);
      itemsByOrder.get(item.order_id).push(item);
    }

    const enriched = orders.map((o) => ({
      ...o,
      items: itemsByOrder.get(o.id) || []
    }));

    res.json({ orders: enriched });
  } catch (err) {
    console.error('Admin orders error:', err);
    res.status(500).json({ error: 'Failed to fetch orders.' });
  }
});

// PATCH /api/admin/orders/:id/status — update order status (and restore stock if cancelled)
router.patch('/orders/:id/status', requireAdminAuth, async (req, res) => {
  const { id } = req.params;
  const { order_status } = req.body;
  const allowed = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];

  if (!allowed.includes(order_status)) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [id]);
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'Order not found.' });
    }

    const current = rows[0];
    // Restore inventory when transitioning into cancelled for the first time
    if (current.order_status !== 'cancelled' && order_status === 'cancelled') {
      const [items] = await conn.query('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [id]);
      for (const item of items) {
        await conn.query(
          'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?',
          [item.quantity, item.product_id]
        );
      }
      await conn.query("UPDATE orders SET order_status = 'cancelled', payment_status = 'refunded' WHERE id = ?", [id]);
      await conn.query("UPDATE payments SET status = 'refunded' WHERE order_id = ?", [id]);
    } else {
      await conn.query('UPDATE orders SET order_status = ? WHERE id = ?', [order_status, id]);
    }

    await conn.commit();
    const [updated] = await pool.query('SELECT * FROM orders WHERE id = ?', [id]);
    res.json({ order: updated[0] });
  } catch (err) {
    await conn.rollback();
    console.error('Error updating order status:', err);
    res.status(500).json({ error: 'Failed to update order status.' });
  } finally {
    conn.release();
  }
});

// POST /api/admin/newsletter — public newsletter signup
router.post('/newsletter', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    await pool.query(
      'INSERT IGNORE INTO newsletter_subscribers (email) VALUES (?)',
      [String(email).trim().toLowerCase()]
    );
    res.status(201).json({ message: 'Subscribed! Enjoy 15% off with code GLOW15.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to subscribe.' });
  }
});

module.exports = router;
