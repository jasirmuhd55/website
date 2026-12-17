const bcrypt = require('bcryptjs');
const { prisma } = require('../config/db');
const AdminModel = require('../models/Admin');
const CustomerModel = require('../models/Customer');
const ProductModel = require('../models/Product');
const OrderModel = require('../models/Order');
const PaymentModel = require('../models/Payment');
const NewsletterModel = require('../models/Newsletter');
const SiteSettingModel = require('../models/SiteSetting');
const {
  EMAIL_RE,
  normalizeEmail,
  validateStrongPassword,
  buildAdminUser,
  signAdminToken
} = require('../utils/authHelpers');
const {
  buildWhatsAppShareUrl,
  formatOrderWhatsAppMessage,
  sendAdminOrderWhatsApp,
  sendTestWhatsAppAlert
} = require('../utils/whatsappService');

const ALLOWED_ORDER_STATUSES = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled'
];

const adminController = {
  async login(req, res) {
    try {
      const { email, password } = req.body || {};
      const cleanEmail = normalizeEmail(email);
      if (!cleanEmail || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const admin = await AdminModel.findByEmail(cleanEmail);
      if (!admin) {
        return res.status(401).json({ error: 'Invalid admin email or password.' });
      }

      const valid = await bcrypt.compare(String(password), admin.password_hash);
      if (!valid) {
        return res.status(401).json({ error: 'Invalid admin email or password.' });
      }

      const token = signAdminToken(admin);
      const user = buildAdminUser(admin);

      res.json({
        token,
        accountType: 'admin',
        admin: user
      });
    } catch (err) {
      console.error('Admin login error:', err);
      res.status(500).json({ error: 'Failed to sign in.' });
    }
  },

  getMe(req, res) {
    res.json({ admin: req.admin });
  },

  async updateAccount(req, res) {
    try {
      const { currentPassword, newEmail, newPassword } = req.body || {};

      if (!currentPassword) {
        return res.status(400).json({ error: 'Current password is required to update credentials.' });
      }

      const admin = await AdminModel.findAuthById(req.admin.id);
      if (!admin) {
        return res.status(401).json({ error: 'Admin account not found.' });
      }

      const passwordMatches = await bcrypt.compare(String(currentPassword), admin.password_hash);
      if (!passwordMatches) {
        return res.status(401).json({ error: 'Current password is incorrect.' });
      }

      const cleanNewEmail = newEmail !== undefined ? normalizeEmail(newEmail) : '';
      const rawNewPassword = newPassword !== undefined ? String(newPassword) : '';

      const emailChanged = Boolean(cleanNewEmail && cleanNewEmail !== admin.email);
      const passwordChanged = Boolean(rawNewPassword);

      if (cleanNewEmail && !EMAIL_RE.test(cleanNewEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }

      if (!emailChanged && !passwordChanged) {
        return res.status(400).json({ error: 'Please enter a new email address or a new password.' });
      }

      if (emailChanged) {
        const [adminCollision, customerCollision] = await Promise.all([
          AdminModel.existsByEmail(cleanNewEmail, admin.id),
          CustomerModel.existsByEmail(cleanNewEmail)
        ]);
        if (adminCollision || customerCollision) {
          return res.status(409).json({
            error: 'This email address is already in use by another account.'
          });
        }
      }

      let passwordHash = null;
      if (passwordChanged) {
        const policyError = validateStrongPassword(rawNewPassword);
        if (policyError) {
          return res.status(400).json({ error: policyError });
        }
        passwordHash = await bcrypt.hash(rawNewPassword, 10);
      }

      const updated = await AdminModel.updateCredentials(admin.id, {
        email: emailChanged ? cleanNewEmail : null,
        passwordHash
      });

      const token = signAdminToken(updated);
      const user = buildAdminUser(updated);

      return res.json({
        message: 'Admin credentials updated. Any other active admin sessions have been signed out.',
        token,
        accountType: 'admin',
        admin: user,
        user
      });
    } catch (err) {
      if (err.code === 'P2002') {
        return res.status(409).json({ error: 'This email address is already in use.' });
      }
      console.error('Admin update account error:', err);
      return res.status(500).json({ error: 'Failed to update admin credentials.' });
    }
  },

  async getDashboard(_req, res) {
    try {
      const [orderStats, productStats, lowStockProducts, recentOrders] = await Promise.all([
        OrderModel.getAdminStats(),
        ProductModel.getAdminStats(),
        ProductModel.getLowStock(6),
        OrderModel.getRecent(6)
      ]);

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
  },

  async getOrders(req, res) {
    try {
      const { status, search } = req.query;
      const orders = await OrderModel.findAllAdminWithItems({ status, search });
      res.json({ orders });
    } catch (err) {
      console.error('Admin orders error:', err);
      res.status(500).json({ error: 'Failed to fetch orders.' });
    }
  },

  async getOrderById(req, res) {
    try {
      const [order, waSettings] = await Promise.all([
        OrderModel.findAdminDetailById(req.params.id),
        SiteSettingModel.getWhatsAppSettings()
      ]);
      if (!order) {
        return res.status(404).json({ error: 'Order not found.' });
      }
      return res.json({
        order: {
          ...order,
          whatsapp_url: buildWhatsAppShareUrl(order, waSettings.adminNumber),
          whatsapp_message: formatOrderWhatsAppMessage(order)
        }
      });
    } catch (err) {
      console.error('Admin order detail error:', err);
      return res.status(500).json({ error: 'Failed to load order details.' });
    }
  },

  async sendOrderWhatsApp(req, res) {
    try {
      const order = await OrderModel.findAdminDetailById(req.params.id);
      if (!order) {
        return res.status(404).json({ error: 'Order not found.' });
      }

      const result = await sendAdminOrderWhatsApp(order, req.body?.phone);
      return res.json(result);
    } catch (err) {
      console.error('Admin send WhatsApp error:', err);
      return res.status(500).json({ error: err.message || 'Failed to send order to WhatsApp.' });
    }
  },

  async getCustomers(req, res) {
    try {
      const { search } = req.query;
      const customers = await CustomerModel.findAllAdminCustomers(search);
      return res.json({ customers });
    } catch (err) {
      console.error('Admin customers error:', err);
      return res.status(500).json({ error: 'Failed to fetch customers.' });
    }
  },

  async getCustomerOrders(req, res) {
    try {
      const cleanEmail = normalizeEmail(decodeURIComponent(req.params.email || ''));
      if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
        return res.status(400).json({ error: 'Valid customer email is required.' });
      }

      const [customers, orders] = await Promise.all([
        CustomerModel.findAllAdminCustomers(cleanEmail),
        OrderModel.findAdminOrdersByEmail(cleanEmail)
      ]);
      const customer = customers.find((c) => c.email === cleanEmail) || {
        customer_id: null,
        is_registered: false,
        name: orders[0]?.customer_name || cleanEmail,
        email: cleanEmail,
        phone: orders[0]?.customer_phone || '',
        order_count: orders.length,
        total_spent: orders
          .filter((o) => o.order_status !== 'cancelled')
          .reduce((sum, o) => sum + Number(o.total_amount), 0)
      };

      return res.json({ customer, orders });
    } catch (err) {
      console.error('Admin customer orders error:', err);
      return res.status(500).json({ error: 'Failed to fetch customer order history.' });
    }
  },

  async updateOrderStatus(req, res) {
    const { id } = req.params;
    const { order_status } = req.body;

    if (!ALLOWED_ORDER_STATUSES.includes(order_status)) {
      return res.status(400).json({ error: 'Invalid order status.' });
    }

    try {
      const updated = await prisma.$transaction(async (tx) => {
        const current = await OrderModel.findByIdInTx(tx, id);
        if (!current) {
          const err = new Error('Order not found.');
          err.statusCode = 404;
          throw err;
        }

        // Restore inventory when transitioning into cancelled for the first time
        if (current.order_status !== 'cancelled' && order_status === 'cancelled') {
          const items = await OrderModel.findItemsByOrderId(id, tx);
          for (const item of items) {
            await ProductModel.restoreStock(tx, item.product_id, item.quantity);
          }
          await OrderModel.markCancelledAndRefunded(tx, id);
          await PaymentModel.markRefundedByOrderId(tx, id);
        } else {
          await OrderModel.updateStatus(tx, id, order_status);
        }

        return OrderModel.findByIdInTx(tx, id);
      });

      res.json({ order: updated });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      console.error('Error updating order status:', err);
      res.status(500).json({ error: 'Failed to update order status.' });
    }
  },

  async subscribeNewsletter(req, res) {
    try {
      const { email } = req.body;
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      await NewsletterModel.subscribe(email);
      res.status(201).json({ message: 'Subscribed! Enjoy 15% off with code GLOW15.' });
    } catch (err) {
      res.status(500).json({ error: 'Failed to subscribe.' });
    }
  },

  async getCustomerCare(_req, res) {
    try {
      const customerCare = await SiteSettingModel.getCustomerCare();
      res.json({ customerCare });
    } catch (err) {
      console.error('Error fetching customer care settings:', err);
      res.status(500).json({ error: 'Failed to load customer care details.' });
    }
  },

  async updateCustomerCare(req, res) {
    try {
      const { email, phone } = req.body || {};
      const cleanEmail = normalizeEmail(email);
      const cleanPhone = String(phone || '').trim();

      if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
        return res.status(400).json({ error: 'Please enter a valid customer care email address.' });
      }

      const phoneDigits = cleanPhone.replace(/\D/g, '');
      if (!cleanPhone || phoneDigits.length < 6 || cleanPhone.length > 40) {
        return res.status(400).json({ error: 'Please enter a valid customer care phone number.' });
      }

      const customerCare = await SiteSettingModel.updateCustomerCare({
        email: cleanEmail,
        phone: cleanPhone
      });

      res.json({
        message: 'Customer care email and phone number updated.',
        customerCare
      });
    } catch (err) {
      console.error('Error updating customer care settings:', err);
      res.status(500).json({ error: 'Failed to update customer care details.' });
    }
  },

  async getWhatsAppSettings(_req, res) {
    try {
      const settings = await SiteSettingModel.getWhatsAppSettingsForAdmin();
      res.json({ settings });
    } catch (err) {
      console.error('Error fetching WhatsApp settings:', err);
      res.status(500).json({ error: 'Failed to load WhatsApp settings.' });
    }
  },

  async updateWhatsAppSettings(req, res) {
    try {
      const body = req.body || {};
      const digits = String(body.adminNumber || '').replace(/\D/g, '');
      if (digits && (digits.length < 7 || digits.length > 15)) {
        return res.status(400).json({
          error: 'Please enter a valid WhatsApp number with country code (7–15 digits, e.g. 919876543210).'
        });
      }

      if (body.webhookUrl && !/^https?:\/\/.+/i.test(String(body.webhookUrl).trim())) {
        return res.status(400).json({ error: 'Webhook URL must start with http:// or https://' });
      }

      const settings = await SiteSettingModel.updateWhatsAppSettings(body);
      res.json({
        message: 'WhatsApp order alert settings saved.',
        settings
      });
    } catch (err) {
      console.error('Error updating WhatsApp settings:', err);
      res.status(500).json({ error: 'Failed to update WhatsApp settings.' });
    }
  },

  async testWhatsAppAlert(req, res) {
    try {
      const result = await sendTestWhatsAppAlert(req.body?.adminNumber);
      res.json(result);
    } catch (err) {
      console.error('Admin test WhatsApp error:', err);
      res.status(500).json({ error: err.message || 'Failed to send test WhatsApp alert.' });
    }
  }
};

module.exports = adminController;
