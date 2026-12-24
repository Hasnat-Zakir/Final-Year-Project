const TripPlan = require('../models/TripPlan');
const Destination = require('../models/Destination');
const Property = require('../models/Property');
const TourPackage = require('../models/TourPackage');
const Agency = require('../models/Agency');
const ApiError = require('../utils/ApiError');

const MAX_PLANS = 20;
const POPULATE = [
  { path: 'days.stops.destination', select: 'name slug images category location summary region' },
  { path: 'days.stay', select: 'name slug type priceFrom images region status verification', populate: { path: 'region', select: 'name slug' } },
];
const STAY_FIELDS = 'name slug type priceFrom images region summary';
const publicStay = (s) => (s && s.status === 'published' && s.verification === 'approved' ? { _id: s._id, name: s.name, slug: s.slug, type: s.type, priceFrom: s.priceFrom, images: s.images, region: s.region } : null);

const present = (p) => ({
  ...p,
  days: p.days.map((d) => ({ ...d, stay: publicStay(d.stay), stops: d.stops.filter((s) => s.destination).map((s) => ({ ...s, destination: { ...s.destination, lat: s.destination.location.coordinates[1], lng: s.destination.location.coordinates[0] } })) })),
});

async function assertDestinations(days = []) {
  const stays = [...new Set(days.map((d) => d.stay).filter(Boolean).map(String))];
  if (stays.length && (await Property.countDocuments({ _id: { $in: stays }, status: 'published', verification: 'approved' })) !== stays.length) throw ApiError.badRequest('One or more stays are not available');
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

// Published, not yet departed tours of verified agencies.
const upcoming = async (extra = {}) => ({ status: 'published', departureDate: { $gte: new Date() }, agency: { $in: await Agency.find({ verification: 'approved' }).distinct('_id') }, ...extra });

// Stays in the regions the plan visits (cheapest first) and upcoming tours that cover any of its destinations.
async function suggestions(destIds) {
  const dests = destIds.length ? await Destination.find({ _id: { $in: destIds }, status: 'published' }).select('region').lean() : [];
  const regions = [...new Set(dests.map((d) => String(d.region)))];
  const [stays, pk] = await Promise.all([
    Property.find({ status: 'published', verification: 'approved', ...(regions.length && { region: { $in: regions } }) })
      .select(STAY_FIELDS).populate('region', 'name slug').sort({ priceFrom: 1 }).limit(12).lean(),
    TourPackage.find(await upcoming(destIds.length ? { destinations: { $in: destIds } } : {}))
      .select('title slug summary price durationDays departureDate images availableSeats destinations').populate('agency', 'name slug').sort({ departureDate: 1 }).limit(6).lean(),
  ]);
  // Rank tours by how many of the plan's destinations they include.
  const want = new Set(destIds.map(String));
  pk.forEach((x) => { x.matches = x.destinations.filter((d) => want.has(String(d))).length; delete x.destinations; });
  pk.sort((a, b) => b.matches - a.matches);
  return { stays, packages: pk };
}

// Copy a published tour's day-by-day itinerary into a new private plan. Destinations of the tour that are named in a
// day's title or text become that day's stops; the traveller can then change anything.
async function fromPackage(user, slug) {
  const full = await TourPackage.findOne(await upcoming({ slug })).populate({ path: 'destinations', match: { status: 'published' }, select: 'name region location' }).lean();
  if (!full) throw ApiError.notFound('Tour not found');
  const dests = (full.destinations || []).filter(Boolean);
  const used = new Set();
  const days = (full.itinerary.length ? full.itinerary : [{ title: full.title, description: '' }]).slice(0, 30).map((d) => {
    const text = `${d.title} ${d.description}`.toLowerCase();
    const stops = dests.filter((x) => !used.has(String(x._id))).filter((x) => text.includes(x.name.toLowerCase()) || (x.name.split(' ')[0].length > 4 && text.includes(x.name.split(' ')[0].toLowerCase()))).slice(0, 10);
    stops.forEach((x) => used.add(String(x._id)));
    return { title: (d.title || '').slice(0, 100), stops: stops.map((x) => ({ destination: x._id, note: '' })) };
  });
  // Any tour destination not mentioned in the text goes on the first day that has no stops (or the last day).
  const left = dests.filter((x) => !used.has(String(x._id)));
  if (left.length) { const d = days.find((x) => !x.stops.length) || days[days.length - 1]; d.stops.push(...left.slice(0, 10 - d.stops.length).map((x) => ({ destination: x._id, note: '' }))); }
  // Suggest a stay for every night (not the last day): the listed stay closest to where the day ends.
  const props = await Property.find({ status: 'published', verification: 'approved', priceFrom: { $gt: 0 } }).select('location').lean();
  const dist = ([x1, y1], [x2, y2]) => (x1 - x2) ** 2 + ((y1 - y2) * 0.8) ** 2; // fine for ranking at this latitude
  let at = null;
  days.forEach((d, i) => {
    const last = d.stops.length && dests.find((x) => String(x._id) === String(d.stops[d.stops.length - 1].destination));
    if (last?.location) at = last.location.coordinates;
    if (i < days.length - 1 && at && props.length) d.stay = props.reduce((best, p) => (dist(p.location.coordinates, at) < dist(best.location.coordinates, at) ? p : best))._id;
  });
  return create(user, { title: full.title.slice(0, 120), startDate: full.departureDate, travellers: 2, notes: `Based on the tour "${full.title}" (${full.durationDays} days, PKR ${full.price.toLocaleString('en-US')} per person). Book it from the Tours page, or travel on your own with this plan.`, days });
}

module.exports = { list, getOwned, create, update, remove, lodgingPrices, suggestions, fromPackage };
