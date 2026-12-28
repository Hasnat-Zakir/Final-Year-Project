const Notification = require('../models/Notification');
const Agency = require('../models/Agency');
const bus = require('../sockets/bus');
const logger = require('../utils/logger');
const ApiError = require('../utils/ApiError');
const { parsePagination, buildMeta } = require('../utils/pagination');

// Creates an in-app notification and pushes it live. Never throws: a failed notification must not break the action that caused it.
async function notify(userId, { type, title, message = '', link = '' }) {
  try {
    if (!userId) return null;
    const n = await Notification.create({ user: userId, type, title, message, link });
    bus.emit(`user:${userId}`, 'notification', { _id: n._id, type, title, message, link, createdAt: n.createdAt });
    return n;
  } catch (e) { logger.error(`notify failed: ${e.message}`); return null; }
}
async function notifyMany(userIds, payload) { return Promise.all([...new Set(userIds.map(String))].map((id) => notify(id, payload))); }
// Tells every active user whose role holds `perm` (or everything): admins and super admins for admin-side alerts.
async function notifyStaff(perm, payload) {
  try {
    const Role = require('../models/Role'); const User = require('../models/User');
    const roles = await Role.find({ $or: [{ permissions: '*' }, { permissions: perm }] }).select('_id').lean();
    const ids = (await User.find({ role: { $in: roles.map((r) => r._id) }, status: 'active' }).select('_id').lean()).map((u) => u._id);
    return await notifyMany(ids, payload);
  } catch (e) { logger.error(`notifyStaff failed: ${e.message}`); return []; }
}
async function toAgencyOwner(agencyId, payload) {
  const a = await Agency.findById(agencyId).select('owner').lean().catch(() => null);
  return notify(a?.owner, payload);
}

async function list(user, query) {
  const p = parsePagination(query);
  const filter = { user: user._id, ...(query.unread && { readAt: { $exists: false } }) };
  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort('-createdAt').skip(p.skip).limit(p.limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: user._id, readAt: { $exists: false } }),
  ]);
  return { items, meta: { ...buildMeta(total, p), unread } };
}
async function markRead(user, id) {
  const n = await Notification.findOneAndUpdate({ _id: id, user: user._id }, { $set: { readAt: new Date() } }, { returnDocument: 'after' }).lean();
  if (!n) throw ApiError.notFound('Notification not found');
  return n;
}
const markAllRead = async (user) => (await Notification.updateMany({ user: user._id, readAt: { $exists: false } }, { $set: { readAt: new Date() } })).modifiedCount;

module.exports = { notify, notifyMany, notifyStaff, toAgencyOwner, list, markRead, markAllRead };
