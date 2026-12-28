const jwt = require('jsonwebtoken');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ACCESS_COOKIE_NAME = 'pg_access';
const REFRESH_COOKIE_NAME = 'pg_refresh';
const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL = '7d';
const ACCESS_COOKIE_MAX_AGE_MS = 15 * 60 * 1000;
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function getJwtSecret() {
  const secret = String(process.env.JWT_SECRET || '').trim();
  if (secret) {
    if (process.env.NODE_ENV === 'production' && secret.length < 32) {
      throw new Error('JWT_SECRET must be at least 32 characters long in production.');
    }
    return secret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production.');
  }
  return 'pureglow_dev_jwt_secret_2026_must_be_at_least_32_chars';
}

const JWT_SECRET = getJwtSecret();

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function validateStrongPassword(password) {
  const value = String(password || '');
  if (value.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (value.length > 128) {
    return 'Password must be 128 characters or fewer.';
  }
  if (!/[A-Z]/.test(value) || !/[a-z]/.test(value) || !/\d/.test(value)) {
    return 'Password must include at least one uppercase letter, one lowercase letter, and one number.';
  }
  return null;
}

function buildAdminUser(admin) {
  return {
    id: admin.id,
    name: admin.name,
    email: admin.email,
    role: admin.role,
    accountType: 'admin'
  };
}

function buildCustomerUser(customer) {
  return {
    id: customer.id,
    name: customer.name,
    email: customer.email,
    phone: customer.phone || '',
    address_line1: customer.address_line1 || '',
    address_line2: customer.address_line2 || '',
    city: customer.city || '',
    state: customer.state || '',
    postal_code: customer.postal_code || '',
    country: customer.country || 'India',
    role: 'customer',
    accountType: 'customer'
  };
}

function signAdminToken(admin) {
  const user = buildAdminUser(admin);
  return jwt.sign(
    { ...user, tokenVersion: admin.token_version ?? 0, tokenType: 'access' },
    JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_TTL }
  );
}

function signCustomerToken(customer) {
  const user = buildCustomerUser(customer);
  return jwt.sign(
    { ...user, tokenVersion: customer.token_version ?? 0, tokenType: 'access' },
    JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_TTL }
  );
}

function signRefreshToken({ id, accountType, tokenVersion }) {
  return jwt.sign(
    {
      id,
      accountType,
      tokenVersion: tokenVersion ?? 0,
      tokenType: 'refresh'
    },
    JWT_SECRET,
    { expiresIn: REFRESH_TOKEN_TTL }
  );
}

function isSecureRequest(req) {
  return (
    process.env.NODE_ENV === 'production' ||
    Boolean(req?.secure) ||
    req?.headers?.['x-forwarded-proto'] === 'https'
  );
}

function setAuthCookies(res, req, { accessToken, refreshToken }) {
  const secure = isSecureRequest(req);
  const base = {
    httpOnly: true,
    secure,
    sameSite: 'lax'
  };

  res.cookie(ACCESS_COOKIE_NAME, accessToken, {
    ...base,
    path: '/api',
    maxAge: ACCESS_COOKIE_MAX_AGE_MS
  });

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...base,
    path: '/api/auth',
    maxAge: REFRESH_COOKIE_MAX_AGE_MS
  });
}

function clearAuthCookies(res, req) {
  const secure = isSecureRequest(req);
  const base = {
    httpOnly: true,
    secure,
    sameSite: 'lax'
  };

  res.clearCookie(ACCESS_COOKIE_NAME, { ...base, path: '/api' });
  res.clearCookie(REFRESH_COOKIE_NAME, { ...base, path: '/api/auth' });
}

function issueAdminSession(res, req, admin) {
  const accessToken = signAdminToken(admin);
  const refreshToken = signRefreshToken({
    id: admin.id,
    accountType: 'admin',
    tokenVersion: admin.token_version ?? 0
  });
  setAuthCookies(res, req, { accessToken, refreshToken });
  return buildAdminUser(admin);
}

function issueCustomerSession(res, req, customer) {
  const accessToken = signCustomerToken(customer);
  const refreshToken = signRefreshToken({
    id: customer.id,
    accountType: 'customer',
    tokenVersion: customer.token_version ?? 0
  });
  setAuthCookies(res, req, { accessToken, refreshToken });
  return buildCustomerUser(customer);
}

module.exports = {
  EMAIL_RE,
  JWT_SECRET,
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  normalizeEmail,
  validateStrongPassword,
  buildAdminUser,
  buildCustomerUser,
  signAdminToken,
  signCustomerToken,
  signRefreshToken,
  setAuthCookies,
  clearAuthCookies,
  issueAdminSession,
  issueCustomerSession
};
