const jwt = require('jsonwebtoken');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getJwtSecret() {
  if (process.env.JWT_SECRET) {
    return process.env.JWT_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production.');
  }
  return 'pureglow_dev_jwt_secret_2026_change_in_prod';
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

function signAdminToken(admin) {
  const user = buildAdminUser(admin);
  return jwt.sign(
    { ...user, tokenVersion: admin.token_version ?? 0 },
    JWT_SECRET,
    { expiresIn: '12h' }
  );
}

module.exports = {
  EMAIL_RE,
  JWT_SECRET,
  normalizeEmail,
  validateStrongPassword,
  buildAdminUser,
  signAdminToken
};
