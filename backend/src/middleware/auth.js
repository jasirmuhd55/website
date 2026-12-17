const jwt = require('jsonwebtoken');
const AdminModel = require('../models/Admin');
const { JWT_SECRET, buildAdminUser } = require('../utils/authHelpers');

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
}

function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    return next();
  } catch (err) {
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
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired admin session token.' });
  }
}

module.exports = { requireAuth, requireAdminAuth, JWT_SECRET };
