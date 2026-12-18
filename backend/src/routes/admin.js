const express = require('express');
const { requireAdminAuth } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const { validateBody, schemas } = require('../middleware/validate');
const adminController = require('../controllers/adminController');

const router = express.Router();

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 20,
  message: 'Too many login attempts. Please try again in a few minutes.'
});

const accountUpdateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 10,
  message: 'Too many credential update attempts. Please try again later.'
});

// POST /api/admin/login
router.post('/login', loginLimiter, validateBody(schemas.login), adminController.login);

// GET /api/admin/me
router.get('/me', requireAdminAuth, adminController.getMe);

// PATCH /api/admin/account — update admin email and/or password (invalidates older tokens)
router.patch(
  '/account',
  requireAdminAuth,
  accountUpdateLimiter,
  validateBody(schemas.adminAccountUpdate),
  adminController.updateAccount
);

// GET /api/admin/dashboard — summary KPIs for admin panel
router.get('/dashboard', requireAdminAuth, adminController.getDashboard);

// GET /api/admin/orders — full orders list with items & payments (supports status & search)
router.get('/orders', requireAdminAuth, adminController.getOrders);

// GET /api/admin/orders/:id — detailed single order with items, payment & customer profile
router.get('/orders/:id', requireAdminAuth, adminController.getOrderById);

// POST /api/admin/orders/:id/whatsapp — send or open formatted order details in WhatsApp
router.post('/orders/:id/whatsapp', requireAdminAuth, adminController.sendOrderWhatsApp);

// PATCH /api/admin/orders/:id/status — update order status (restores stock on cancel)
router.patch(
  '/orders/:id/status',
  requireAdminAuth,
  validateBody(schemas.orderStatus),
  adminController.updateOrderStatus
);

// GET /api/admin/customers — customer directory (registered + guest checkout buyers)
router.get('/customers', requireAdminAuth, adminController.getCustomers);

// GET /api/admin/customers/:email/orders — full order history for a customer
router.get('/customers/:email/orders', requireAdminAuth, adminController.getCustomerOrders);

// GET /api/admin/customer-care — get customer care email & phone
router.get('/customer-care', requireAdminAuth, adminController.getCustomerCare);

// PATCH /api/admin/customer-care — update customer care email & phone
router.patch(
  '/customer-care',
  requireAdminAuth,
  validateBody(schemas.customerCare),
  adminController.updateCustomerCare
);

// GET /api/admin/whatsapp-settings — get WhatsApp auto-alert config (masked secrets)
router.get('/whatsapp-settings', requireAdminAuth, adminController.getWhatsAppSettings);

// PATCH /api/admin/whatsapp-settings — save WhatsApp auto-alert config
router.patch(
  '/whatsapp-settings',
  requireAdminAuth,
  validateBody(schemas.whatsappSettings),
  adminController.updateWhatsAppSettings
);

// POST /api/admin/whatsapp-settings/test — send a test WhatsApp alert
router.post('/whatsapp-settings/test', requireAdminAuth, adminController.testWhatsAppAlert);

module.exports = router;
