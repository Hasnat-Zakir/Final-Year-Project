const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const env = require('../config/env');

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const signAccess = (user) => jwt.sign({ sub: String(user._id) }, env.jwt.accessSecret, { expiresIn: env.jwt.accessExpires });
const signRefresh = (user) => jwt.sign({ sub: String(user._id), jti: crypto.randomUUID() }, env.jwt.refreshSecret, { expiresIn: env.jwt.refreshExpires });
const verifyAccess = (t) => jwt.verify(t, env.jwt.accessSecret);
const verifyRefresh = (t) => jwt.verify(t, env.jwt.refreshSecret);
const randomToken = () => crypto.randomBytes(32).toString('hex');

module.exports = { sha256, signAccess, signRefresh, verifyAccess, verifyRefresh, randomToken };
