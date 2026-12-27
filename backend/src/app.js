const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const apiRoutes = require('./routes');
const paymentController = require('./controllers/paymentController');
const { getAllowedOrigins, verifyCsrfOrigin } = require('./middleware/csrf');
const { logServerError } = require('./utils/safeLogger');

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    frameguard: { action: 'deny' },
    xContentTypeOptions: true
  })
);

const allowedOrigins = getAllowedOrigins();
app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / server-to-server requests without an Origin header
      if (!origin) return callback(null, true);
      const cleanOrigin = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(cleanOrigin)) {
        return callback(null, true);
      }
      const err = new Error('Not allowed by CORS');
      err.statusCode = 403;
      return callback(err);
    },
    credentials: true
  })
);

app.use(cookieParser());

// Razorpay webhook MUST use raw body BEFORE express.json() and bypass browser CSRF Origin check
app.post(
  '/api/payments/webhook',
  express.raw({ type: 'application/json' }),
  paymentController.handleWebhook
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Verify Origin/Referer on all state-changing API requests + mount routes
app.use('/api', verifyCsrfOrigin, apiRoutes);

// Global error handler (including multer file errors)
app.use((err, _req, res, _next) => {
  logServerError('Unhandled API error:', err);

  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Uploaded image exceeds the 5 MB limit.' });
  }

  const statusCode = Number(err?.statusCode || err?.status) || 500;
  const isProd = process.env.NODE_ENV === 'production';

  if (statusCode >= 500) {
    return res.status(500).json({
      error: isProd ? 'An unexpected server error occurred.' : err?.message || 'Server error'
    });
  }

  return res.status(statusCode).json({
    error: err?.message || 'Invalid request.'
  });
});

module.exports = app;
