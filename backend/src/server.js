const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const { ensureDatabaseInitialized } = require('./utils/initDb');
const categoriesRouter = require('./routes/categories');
const productsRouter = require('./routes/products');
const ordersRouter = require('./routes/orders');
const promosRouter = require('./routes/promos');
const authRouter = require('./routes/auth');
const adminRouter = require('./routes/admin');

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : '*',
    credentials: true
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve uploaded product images
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'pureglow-api' });
});

app.use('/api/categories', categoriesRouter);
app.use('/api/products', productsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/promos', promosRouter);
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);

// Global error handler (including multer file errors)
app.use((err, _req, res, _next) => {
  console.error('Unhandled API error:', err);
  res.status(err.status || 400).json({ error: err.message || 'Server error' });
});

async function start() {
  try {
    await ensureDatabaseInitialized();
    console.log('[DB] MySQL connected & schema verified.');
  } catch (err) {
    console.warn(
      '[DB] Warning: Could not auto-initialize MySQL on boot:',
      err.message,
      '\nMake sure MySQL Server is running and backend/.env credentials are correct.'
    );
  }

  app.listen(PORT, () => {
    console.log(`[API] PureGlow backend listening on http://localhost:${PORT}`);
  });
}

start();
