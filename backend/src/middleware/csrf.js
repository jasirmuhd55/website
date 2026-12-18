const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function getAllowedOrigins() {
  const raw = String(process.env.CLIENT_ORIGIN || '').trim();
  const parsed = raw
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter((o) => o && o !== '*');

  if (parsed.length > 0) {
    return parsed;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('CLIENT_ORIGIN must be explicitly configured in production (wildcards are disallowed).');
  }

  return ['http://localhost:5173', 'http://127.0.0.1:5173'];
}

function extractOrigin(headerValue) {
  if (!headerValue) return null;
  try {
    return new URL(String(headerValue)).origin;
  } catch {
    return null;
  }
}

function verifyCsrfOrigin(req, res, next) {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }

  let allowedOrigins;
  try {
    allowedOrigins = getAllowedOrigins();
  } catch (err) {
    return res.status(500).json({ error: 'Server origin configuration error.' });
  }

  const requestOrigin = extractOrigin(req.headers.origin) || extractOrigin(req.headers.referer);

  if (!requestOrigin) {
    const hasAuthCookies = Boolean(req.cookies?.pg_access || req.cookies?.pg_refresh);
    if (process.env.NODE_ENV === 'production' || hasAuthCookies) {
      return res.status(403).json({ error: 'Origin verification failed.' });
    }
    return next();
  }

  if (!allowedOrigins.includes(requestOrigin)) {
    return res.status(403).json({ error: 'Cross-origin request rejected.' });
  }

  return next();
}

module.exports = {
  getAllowedOrigins,
  verifyCsrfOrigin
};
