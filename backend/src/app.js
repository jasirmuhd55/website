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

// Clean JSON 404 handler for unknown API endpoints (never return HTML error pages)
app.use('/api', (_req, res) => {
  return res.status(404).json({
    error: 'The requested resource was not found.'
  });
});

// Global error handler (returns safe, client-friendly messages; logs technical details server-side)
app.use((err, _req, res, _next) => {
  logServerError('Unhandled API error:', err);

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid request format. Please try again.' });
  }

  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Uploaded image exceeds the 5 MB limit.' });
  }

  if (err?.code === 'P2002') {
    return res.status(409).json({ error: 'This record already exists.' });
  }

  if (err?.code === 'P2025') {
    return res.status(404).json({ error: 'The requested item was not found.' });
  }

  if (err?.code === 'P1001' || err?.code === 'P1002') {
    return res.status(503).json({
      error: 'Service is temporarily unavailable. Please try again shortly.'
    });
  }

  const statusCode = Number(err?.statusCode || err?.status) || 500;

  if (statusCode >= 500) {
    return res.status(statusCode === 502 || statusCode === 503 || statusCode === 504 ? statusCode : 500).json({
      error:
        statusCode === 502 || statusCode === 503 || statusCode === 504
          ? 'Service is temporarily unavailable. Please try again shortly.'
          : 'Something went wrong on our end. Please try again in a moment.'
    });
  }

  return res.status(statusCode).json({
    error: err?.message || 'Invalid request. Please check your details and try again.'
  });
});

module.exports = app;
