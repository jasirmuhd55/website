const jwt = require('jsonwebtoken');
const AdminModel = require('../models/Admin');
const CustomerModel = require('../models/Customer');
const {
  JWT_SECRET,
  ACCESS_COOKIE_NAME,
  buildAdminUser,
  buildCustomerUser
} = require('../utils/authHelpers');

function extractToken(req) {
  if (req.cookies?.[ACCESS_COOKIE_NAME]) {
    return req.cookies[ACCESS_COOKIE_NAME];
  }
  const authHeader = req.headers.authorization || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
}

async function resolveAuthenticatedUser(decoded) {
  if (!decoded || decoded.tokenType === 'refresh') {
    return null;
  }

  const isAdminAccount =
    decoded.accountType === 'admin' ||
    (!decoded.accountType && (decoded.role === 'super_admin' || decoded.role === 'manager'));

  if (isAdminAccount) {
    const admin = await AdminModel.findById(decoded.id);
    if (!admin || (decoded.tokenVersion ?? 0) !== admin.token_version) {
      return null;
    }
    return { accountType: 'admin', user: buildAdminUser(admin) };
  }

  const customer = await CustomerModel.findById(decoded.id);
  if (!customer || (decoded.tokenVersion ?? 0) !== customer.token_version) {
    return null;
  }
  return { accountType: 'customer', user: buildCustomerUser(customer) };
}

async function optionalAuth(req, _res, next) {
  const token = extractToken(req);
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const resolved = await resolveAuthenticatedUser(decoded);
    if (resolved) {
      req.user = resolved.user;
      if (resolved.accountType === 'admin') {
        req.admin = resolved.user;
      }
    }
  } catch {
    // Ignore invalid/expired token for optional auth
  }
  return next();
}

async function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const resolved = await resolveAuthenticatedUser(decoded);
    if (!resolved) {
      return res.status(401).json({ error: 'Invalid or expired session token.' });
    }
    req.user = resolved.user;
    if (resolved.accountType === 'admin') {
      req.admin = resolved.user;
    }
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token.' });
  }
}

async function requireAdminAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please log in as admin.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.tokenType === 'refresh') {
      return res.status(401).json({ error: 'Invalid session token.' });
    }

    const isAdminAccount =
      decoded.accountType === 'admin' ||
      (!decoded.accountType && (decoded.role === 'super_admin' || decoded.role === 'manager'));

    if (!isAdminAccount) {
      return res.status(403).json({ error: 'Admin access required.' });
    }

    const admin = await AdminModel.findById(decoded.id);
    if (!admin || (decoded.tokenVersion ?? 0) !== admin.token_version) {
      return res.status(401).json({
        error: 'Admin session has expired or credentials were updated. Please sign in again.'
      });
    }

    const freshAdmin = buildAdminUser(admin);
    req.admin = freshAdmin;
    req.user = freshAdmin;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired admin session token.' });
  }
}

module.exports = {
  extractToken,
  optionalAuth,
  requireAuth,
  requireAdminAuth,
  JWT_SECRET
};
