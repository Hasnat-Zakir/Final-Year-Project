const Review = require('../models/Review');
const Property = require('../models/Property');
const Agency = require('../models/Agency');
const RoomBooking = require('../models/RoomBooking');
const Booking = require('../models/Booking');
const ApiError = require('../utils/ApiError');
const { today } = require('../utils/dates');
const { parsePagination, buildMeta } = require('../utils/pagination');

const TARGETS = {
  property: { Model: Property, publicFilter: { status: 'published', verification: 'approved' },
    verified: (u, id) => RoomBooking.exists({ guest: u._id, property: id, status: 'accepted', checkOut: { $lte: today() } }),
    need: 'You can review a property after your stay has ended.' },
  agency: { Model: Agency, publicFilter: { verification: 'approved' },
    verified: (u, id) => Booking.exists({ tourist: u._id, agency: id, status: 'completed' }),
    need: 'You can review an agency after completing one of its tours.' },
};
const cfg = (type) => { const c = TARGETS[type]; if (!c) throw ApiError.badRequest('Unknown review target'); return c; };

async function assertTarget(type, id) {
  if (!(await cfg(type).Model.exists({ _id: id, ...cfg(type).publicFilter }))) throw ApiError.notFound('Nothing to review here');
}

async function refreshRating(type, id) {
  const [row] = await Review.aggregate([{ $match: { targetType: type, target: id, status: 'published' } }, { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } }]);
  await cfg(type).Model.updateOne({ _id: id }, { rating: { avg: row ? Math.round(row.avg * 10) / 10 : 0, count: row?.count || 0 } });
}

async function eligibility(user, type, id) {
  await assertTarget(type, id);
  const existing = await Review.findOne({ targetType: type, target: id, author: user._id }).lean();
  if (existing) return { canReview: false, existing };
  const verified = await cfg(type).verified(user, id);
  return verified ? { canReview: true } : { canReview: false, reason: cfg(type).need };
}

async function create(user, { targetType, target, rating, comment = '' }) {
  const e = await eligibility(user, targetType, target);
  if (e.existing) throw ApiError.conflict('You have already reviewed this');
  if (!e.canReview) throw ApiError.forbidden(e.reason);
  const doc = await Review.create({ targetType, target, author: user._id, rating, comment });
  await refreshRating(targetType, doc.target);
  return doc.toObject();
}

async function loadOwn(user, id) {
  const r = await Review.findById(id);
  if (!r || String(r.author) !== String(user._id)) throw ApiError.notFound('Review not found');
  return r;
}
async function updateOwn(user, id, patch) {
  const r = await loadOwn(user, id);
  Object.assign(r, patch);
  await r.save();
  await refreshRating(r.targetType, r.target);
  return r.toObject();
}
async function removeOwn(user, id) {
  const r = await loadOwn(user, id);
  await r.deleteOne();
  await refreshRating(r.targetType, r.target);
}

// Public list for one target, with rating summary. Reviewers are shown by first name + initial only.
async function listFor(type, id, query) {
  cfg(type);
  const p = parsePagination(query);
  const filter = { targetType: type, target: id, status: 'published' };
  const [items, total, dist] = await Promise.all([
    Review.find(filter).populate('author', 'name').sort('-createdAt').skip(p.skip).limit(p.limit).lean(),
    Review.countDocuments(filter),
    Review.aggregate([{ $match: { ...filter, target: new (require('mongoose').Types.ObjectId)(id) } }, { $group: { _id: '$rating', n: { $sum: 1 } } }]),
  ]);
  const count = dist.reduce((s, d) => s + d.n, 0);
  const avg = count ? Math.round((dist.reduce((s, d) => s + d._id * d.n, 0) / count) * 10) / 10 : 0;
  const shortName = (n = '') => { const [f, ...rest] = n.trim().split(/\s+/); return rest.length ? `${f} ${rest.at(-1)[0]}.` : f || 'Traveller'; };
  return {
    items: items.map((r) => ({ _id: r._id, rating: r.rating, comment: r.comment, createdAt: r.createdAt, author: shortName(r.author?.name), authorId: String(r.author?._id) })),
    meta: { ...buildMeta(total, p), summary: { avg, count, distribution: [5, 4, 3, 2, 1].map((s) => ({ stars: s, count: dist.find((d) => d._id === s)?.n || 0 })) } },
  };
}

// Moderation (review:moderate)
async function listAll(query) {
  const p = parsePagination(query);
  const filter = { ...(query.status && { status: query.status }), ...(query.targetType && { targetType: query.targetType }) };
  const [items, total] = await Promise.all([
    Review.find(filter).populate('author', 'name email').sort('-createdAt').skip(p.skip).limit(p.limit).lean(), Review.countDocuments(filter)]);
  return { items, meta: buildMeta(total, p) };
}
async function moderate(id, { status, reason = '' }) {
  const r = await Review.findByIdAndUpdate(id, { status, moderationNote: status === 'hidden' ? reason : '' }, { returnDocument: 'after' });
  if (!r) throw ApiError.notFound('Review not found');
  await refreshRating(r.targetType, r.target);
  return r.toObject();
}

module.exports = { eligibility, create, updateOwn, removeOwn, listFor, listAll, moderate };
