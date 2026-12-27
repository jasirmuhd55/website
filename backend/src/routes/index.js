const express = require('express');
const categoriesRouter = require('./categories');
const productsRouter = require('./products');
const ordersRouter = require('./orders');
const paymentsRouter = require('./payments');
const authRouter = require('./auth');
const adminRouter = require('./admin');
const settingsRouter = require('./settings');

const router = express.Router();

router.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'pureglow-api' });
});

router.use('/categories', categoriesRouter);
router.use('/products', productsRouter);
router.use('/orders', ordersRouter);
router.use('/payments', paymentsRouter);
router.use('/auth', authRouter);
router.use('/admin', adminRouter);
router.use('/settings', settingsRouter);

module.exports = router;
