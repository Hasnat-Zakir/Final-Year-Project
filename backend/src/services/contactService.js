const ContactMessage = require('../models/ContactMessage');
const { notifyStaff } = require('./notificationService');
const { parsePagination, buildMeta } = require('../utils/pagination');
const ApiError = require('../utils/ApiError');

async function create(data, userId) {
  const m = await ContactMessage.create({ name: data.name, email: data.email || '', phone: data.phone || '', message: data.message, page: data.page || '', user: userId });
  await notifyStaff('content:manage', { type: 'contact_message', title: 'New message from the website', message: `${m.name}: ${m.message.slice(0, 120)}`, link: '/admin/messages' });
  return { _id: m._id };
}

async function list(query) {
  const p = parsePagination(query);
  const filter = query.status ? { status: query.status } : { status: { $ne: 'archived' } };
  const [items, total, unread] = await Promise.all([ContactMessage.find(filter).sort('-createdAt').skip(p.skip).limit(p.limit).lean(), ContactMessage.countDocuments(filter), ContactMessage.countDocuments({ status: 'new' })]);
  return { items, meta: { ...buildMeta(total, p), unread } };
}

async function setStatus(id, status) {
  const m = await ContactMessage.findByIdAndUpdate(id, { $set: { status } }, { returnDocument: 'after' }).lean();
  if (!m) throw ApiError.notFound('Message not found');
  return m;
}
async function remove(id) {
  if (!(await ContactMessage.findByIdAndDelete(id))) throw ApiError.notFound('Message not found');
}

module.exports = { create, list, setStatus, remove };
