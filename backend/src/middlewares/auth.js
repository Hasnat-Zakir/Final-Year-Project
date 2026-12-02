const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const users = require('../repositories/userRepository');
const { verifyAccess } = require('../utils/tokens');

const load = async (req) => {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) throw ApiError.unauthorized();
  let payload;
  try { payload = verifyAccess(h.slice(7)); } catch { throw ApiError.unauthorized('Invalid or expired token'); }
  const user = await users.findById(payload.sub);
  if (!user || user.status !== 'active') throw ApiError.unauthorized('Account unavailable');
  return user;
};

exports.authenticate = asyncHandler(async (req, res, next) => { req.user = await load(req); next(); });

// Attaches req.user when a valid token is present; otherwise continues anonymously.
exports.optionalAuth = asyncHandler(async (req, res, next) => {
  try { req.user = await load(req); } catch { /* anonymous */ }
  next();
});

exports.authenticate.docs = { auth: true };
exports.authorize = (...roleNames) => Object.assign((req, res, next) =>
  roleNames.includes(req.user.role.name) ? next() : next(ApiError.forbidden()), { docs: { roles: roleNames } });

const has = (user, perm) => user.role.permissions.includes('*') || user.role.permissions.includes(perm);
exports.hasPermission = has;
exports.can = (...perms) => Object.assign((req, res, next) =>
  perms.some((p) => has(req.user, p)) ? next() : next(ApiError.forbidden()), { docs: { perms } });
