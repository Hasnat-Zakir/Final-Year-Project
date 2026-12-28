const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const xss = require('xss');
const env = require('../config/env');

// Fields that must reach the service byte-for-byte (xss escaping would silently alter passwords/tokens).
const RAW_KEYS = /^(password|currentPassword|newPassword|token|refreshToken)$/;

// Recursively strips HTML/script from string inputs.
function clean(v, key) {
  if (typeof v === 'string') return RAW_KEYS.test(key || '') ? v : xss(v);
  if (Array.isArray(v)) return v.map((x) => clean(x, key));
  if (v && typeof v === 'object') { for (const k of Object.keys(v)) v[k] = clean(v[k], k); }
  return v;
}

// Removes Mongo operator keys ($...) and dotted keys from user input (NoSQL injection).
function stripOperators(v) {
  if (Array.isArray(v)) { v.forEach(stripOperators); return; }
  if (v && typeof v === 'object') {
    for (const k of Object.keys(v)) {
      if (k.startsWith('$') || k.includes('.')) delete v[k];
      else stripOperators(v[k]);
    }
  }
}

// Express 5: req.query is a getter returning a fresh object, so pin a sanitized copy.
const sanitizeInput = (req, res, next) => {
  stripOperators(req.body);
  stripOperators(req.params);
  const q = { ...req.query };
  stripOperators(q);
  clean(q);
  Object.defineProperty(req, 'query', { value: q, writable: true, configurable: true, enumerable: true });
  clean(req.body);
  next();
};

// Authenticated API responses must never be stored by shared caches or the browser history cache.
const noStoreWhenAuthenticated = (req, res, next) => {
  if (req.headers.authorization && !res.getHeader('Cache-Control')) res.setHeader('Cache-Control', 'private, no-store');
  next();
};

// Cookie-based endpoints (refresh / logout) must only be called from our own website. Browsers always send an Origin
// header on cross-site POSTs, so a request from any other site is refused. Requests without Origin (tools, same-origin) pass.
exports.requireTrustedOrigin = (req, res, next) => {
  const o = req.headers.origin;
  if (o && !env.clientOrigins.includes(o.replace(/\/+$/, ''))) return res.status(403).json({ success: false, message: 'Origin not allowed' });
  next();
};

exports.applySecurity = (app) => {
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: env.clientOrigins, credentials: true }));
  app.use(noStoreWhenAuthenticated);
  app.use(sanitizeInput);
};

exports.apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 500, standardHeaders: true, legacyHeaders: false });
exports.authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many attempts, try again later' } });
// Public contact form: a handful of messages per visitor every 15 minutes keeps spam out.
exports.contactLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: process.env.NODE_ENV === 'test' ? 1000 : 6, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'You have sent several messages already. Please try again in a few minutes.' } });
