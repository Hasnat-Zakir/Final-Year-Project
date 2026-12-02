const TripPlan = require('../models/TripPlan');
const Destination = require('../models/Destination');
const Property = require('../models/Property');
const ApiError = require('../utils/ApiError');

const MAX_PLANS = 20;
const POPULATE = { path: 'days.stops.destination', select: 'name slug images category location summary' };

const present = (p) => ({
  ...p,
  days: p.days.map((d) => ({ ...d, stops: d.stops.filter((s) => s.destination).map((s) => ({ ...s, destination: { ...s.destination, lat: s.destination.location.coordinates[1], lng: s.destination.location.coordinates[0] } })) })),
});

async function assertDestinations(days = []) {
  const ids = [...new Set(days.flatMap((d) => d.stops.map((s) => String(s.destination))))];
  if (ids.length && (await Destination.countDocuments({ _id: { $in: ids }, status: 'published' })) !== ids.length) throw ApiError.badRequest('One or more destinations are not available');
}

const list = (user) => TripPlan.find({ owner: user._id }).select('title startDate travellers days updatedAt').sort('-updatedAt').lean()
  .then((rows) => rows.map((p) => ({ _id: p._id, title: p.title, startDate: p.startDate, travellers: p.travellers, dayCount: p.days.length, stopCount: p.days.reduce((n, d) => n + d.stops.length, 0), updatedAt: p.updatedAt })));

async function getOwned(user, id) {
  const plan = await TripPlan.findOne({ _id: id, owner: user._id }).populate(POPULATE).lean();
  if (!plan) throw ApiError.notFound('Plan not found');
  return present(plan);
}
async function create(user, data) {
  if ((await TripPlan.countDocuments({ owner: user._id })) >= MAX_PLANS) throw ApiError.conflict(`You can keep up to ${MAX_PLANS} plans. Delete one first.`);
  await assertDestinations(data.days);
  return (await TripPlan.create({ ...data, owner: user._id })).toObject();
}
async function update(user, id, patch) {
  await assertDestinations(patch.days);
  const plan = await TripPlan.findOneAndUpdate({ _id: id, owner: user._id }, { $set: patch }, { returnDocument: 'after' }).lean();
  if (!plan) throw ApiError.notFound('Plan not found');
  return plan;
}
async function remove(user, id) {
  if (!(await TripPlan.findOneAndDelete({ _id: id, owner: user._id }))) throw ApiError.notFound('Plan not found');
}

// Real prices from approved listings, to prefill the budget calculator (no invented rates).
async function lodgingPrices(region) {
  const match = { status: 'published', verification: 'approved', priceFrom: { $ne: null, $gt: 0 }, ...(region && { region: new (require('mongoose').Types.ObjectId)(region) }) };
  const [row] = await Property.aggregate([{ $match: match }, { $group: { _id: null, avg: { $avg: '$priceFrom' }, min: { $min: '$priceFrom' }, max: { $max: '$priceFrom' }, count: { $sum: 1 } } }]);
  return row ? { avg: Math.round(row.avg), min: row.min, max: row.max, count: row.count } : { avg: null, min: null, max: null, count: 0 };
}

module.exports = { list, getOwned, create, update, remove, lodgingPrices };
