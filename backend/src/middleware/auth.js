const jwt = require('jsonwebtoken');
const { httpError } = require('./errorHandler');
const SECRET = () => { if (process.env.JWT_SECRET) return process.env.JWT_SECRET; if (process.env.NODE_ENV === 'test') return 'test-only-secret'; throw new Error('JWT_SECRET must be set in backend/.env'); };
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(httpError(401, 'UNAUTHORIZED', 'Login required.'));
  try { req.user = jwt.verify(token, SECRET()); next(); }
  catch { next(httpError(401, 'UNAUTHORIZED', 'Invalid or expired token.')); }
}
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') return next(httpError(403, 'FORBIDDEN', 'Admin access required.'));
  next();
}
module.exports = { requireAuth, requireAdmin, SECRET };
