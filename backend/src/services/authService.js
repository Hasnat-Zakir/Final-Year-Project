const bcrypt = require('bcryptjs');
const { checkEmail } = require('../utils/emailCheck');
const users = require('../repositories/userRepository');
const roles = require('../repositories/roleRepository');
const ApiError = require('../utils/ApiError');
const t = require('../utils/tokens');
const mailer = require('../utils/mailer');
const env = require('../config/env');
const logger = require('../utils/logger');

const MAX_SESSIONS = 5;
const REFRESH_MS = 7 * 24 * 3600 * 1000;
const hash = (p) => bcrypt.hash(p, 12);

async function issueTokens(user) {
  const refreshToken = t.signRefresh(user);
  const entry = { hash: t.sha256(refreshToken), expiresAt: new Date(Date.now() + REFRESH_MS) };
  const live = (user.refreshTokens || []).filter((r) => r.expiresAt > new Date()).slice(-(MAX_SESSIONS - 1));
  await users.model.updateOne({ _id: user._id }, { $set: { refreshTokens: [...live, entry] } });
  return { accessToken: t.signAccess(user), refreshToken };
}

async function register({ name, email, password, role = 'tourist', phone }) {
  const chk = await checkEmail(email);
  if (!chk.ok) throw ApiError.badRequest(chk.message, [{ field: 'email', message: chk.message }]);
  if (await users.findByEmail(email)) throw ApiError.conflict('Email already registered');
  const roleDoc = await roles.findByName(role);
  if (!roleDoc) throw ApiError.badRequest('Invalid role');
  const user = await users.create({ name, email, phone, passwordHash: await hash(password), role: roleDoc._id });
  const full = await users.findByEmail(email, { withSecrets: true });
  const tokens = await issueTokens(full);
  return { user: await users.findById(user._id), ...tokens };
}

async function login({ email, password }) {
  const user = await users.findByEmail(email, { withSecrets: true });
  // Same error for unknown email / wrong password to avoid account enumeration.
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) throw ApiError.unauthorized('Invalid email or password');
  if (user.status !== 'active') throw ApiError.forbidden('Account is suspended');
  const tokens = await issueTokens(user);
  return { user: await users.findById(user._id), ...tokens };
}

async function refresh(refreshToken) {
  if (!refreshToken) throw ApiError.unauthorized('No refresh token');
  let payload;
  try { payload = t.verifyRefresh(refreshToken); } catch { throw ApiError.unauthorized('Invalid refresh token'); }
  const user = await users.model.findById(payload.sub).select('+refreshTokens').populate('role');
  const h = t.sha256(refreshToken);
  const idx = user ? user.refreshTokens.findIndex((r) => r.hash === h) : -1;
  if (!user || idx === -1 || user.status !== 'active') {
    // Reuse of a rotated token => revoke all sessions.
    if (user) await users.model.updateOne({ _id: user._id }, { $set: { refreshTokens: [] } });
    throw ApiError.unauthorized('Invalid refresh token');
  }
  user.refreshTokens.splice(idx, 1); // rotate
  const tokens = await issueTokens(user);
  return { user: await users.findById(user._id), ...tokens };
}

async function logout(refreshToken) {
  if (!refreshToken) return;
  try {
    const p = t.verifyRefresh(refreshToken);
    await users.model.updateOne({ _id: p.sub }, { $pull: { refreshTokens: { hash: t.sha256(refreshToken) } } });
  } catch { /* already invalid */ }
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await users.model.findById(userId).select('+passwordHash');
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) throw ApiError.badRequest('Current password is incorrect');
  await users.model.updateOne({ _id: userId }, { $set: { passwordHash: await hash(newPassword), refreshTokens: [] } });
}

async function forgotPassword(email) {
  // Said for everybody (never per account), so it does not reveal which emails exist.
  if (process.env.NODE_ENV === 'production' && !mailer.isConfigured()) throw ApiError.unavailable('Password reset by e-mail is not available right now. Please contact the site administrator.');
  const user = await users.model.findOne({ email: String(email).toLowerCase() });
  if (!user) return; // never reveal whether the email exists
  const raw = t.randomToken();
  await users.model.updateOne({ _id: user._id }, { $set: { resetToken: { hash: t.sha256(raw), expiresAt: new Date(Date.now() + 3600 * 1000) } } });
  const link = `${env.clientUrl}/reset-password?token=${raw}`;
  try { await mailer.sendMail({ to: user.email, subject: 'Reset your password', text: `Use this link within 1 hour: ${link}` }); }
  catch (e) { logger.error(`Could not send reset e-mail: ${e.message}`); } // never turn a mail failure into a response that reveals the account exists
}

async function resetPassword({ token, password }) {
  const user = await users.model.findOne({ 'resetToken.hash': t.sha256(token), 'resetToken.expiresAt': { $gt: new Date() } });
  if (!user) throw ApiError.badRequest('Reset link is invalid or expired');
  await users.model.updateOne({ _id: user._id }, { $set: { passwordHash: await hash(password), refreshTokens: [] }, $unset: { resetToken: 1 } });
}

module.exports = { register, login, refresh, logout, changePassword, forgotPassword, resetPassword };
