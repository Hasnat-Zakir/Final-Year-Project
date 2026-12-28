const crypto = require('crypto');
const TripBooking = require('../models/TripBooking');
const TripRoute = require('../models/TripRoute');
const Property = require('../models/Property');
const budget = require('./budgetPlannerService');
const { notify, notifyMany } = require('./notificationService');
const User = require('../models/User');
const Role = require('../models/Role');
const { parseDay, today } = require('../utils/dates');
const { parsePagination, buildMeta } = require('../utils/pagination');
const ApiError = require('../utils/ApiError');

const DAY = 86400000;
const addDays = (d, n) => new Date(d.getTime() + n * DAY);
const iso = (d) => d.toISOString().slice(0, 10);
const LABEL = { pending: 'Waiting for admin confirmation', confirmed: 'Confirmed - your trip is booked', rejected: 'Not approved', cancelled: 'Cancelled' };

async function loadRoute(slug) {
  const r = await TripRoute.findOne({ slug, status: 'published' })
    .populate({ path: 'days.destinations', match: { status: 'published' }, select: 'name slug location region' }).lean();
  if (!r) throw ApiError.notFound('This trip is no longer available');
  r.days.forEach((d) => { d.destinations = d.destinations.filter(Boolean); });
  return r;
}
const stayPool = () => Property.find({ status: 'published', verification: 'approved', priceFrom: { $gt: 0 } })
  .select('name slug type priceFrom location region').populate('region', 'name').lean();

/**
 * Prices a trip from the database and the admin rates, never from the browser.
 * input: { route, style, startDate, travellers, arrival, stays: { [night]: propertyId } }
 */
async function quote(input) {
  const { route: slug, style, travellers, arrival = 'none', stays: overrides = {} } = input;
  const start = parseDay(input.startDate);
  if (!start) throw ApiError.badRequest('Start date must be a valid date');
  if (start < today()) throw ApiError.badRequest('Start date cannot be in the past');
  const [route, settings, pool] = await Promise.all([loadRoute(slug), budget.getSettings(), stayPool()]);
  const nights = budget.nightsFor(route, pool, settings.stayRadiusKm);
  const adjusted = nights.map((n) => {
    const want = overrides[n.night];
    if (!want) return n;
    const p = n.options.find((o) => String(o._id) === String(want));
    if (!p) throw ApiError.badRequest(`That hotel is not an option for night ${n.night}`);
    return { ...n, options: [p] };
  });
  const tier = budget.priceRoute(route, adjusted, settings, { travellers, arrival }).find((t) => t.style === style);
  if (!tier) throw ApiError.badRequest('Unknown travel style');

  // One entry per hotel: consecutive nights at the same hotel are grouped.
  const stays = [];
  for (const n of tier.nights) {
    if (!n.stay) continue;
    const last = stays[stays.length - 1];
    if (last && last.lastNight === n.night - 1 && String(last.property._id) === String(n.stay._id)) last.lastNight = n.night;
    else stays.push({ firstNight: n.night, lastNight: n.night, property: n.stay });
  }
  for (const s of stays) { s.nights = s.lastNight - s.firstNight + 1; s.checkIn = addDays(start, s.firstNight - 1); s.checkOut = addDays(s.checkIn, s.nights); }

  const lines = tier.lines.map((l) => ({ ...l, estimate: true })); // every figure is an estimate; nothing is paid or booked through the site
  return {
    route: { name: route.name, slug: route.slug, startPoint: route.startPoint },
    style: tier.style, styleLabel: tier.label, arrival, startDate: iso(start), endDate: iso(addDays(start, route.days.length - 1)),
    travellers, rooms: Math.ceil(travellers / settings.peoplePerRoom),
    days: route.days.map((d, i) => ({ day: i + 1, date: iso(addDays(start, i)), title: d.title, km: d.km, note: d.note, destinations: d.destinations.map((x) => ({ name: x.name, slug: x.slug })) })),
    nights: nights.map((n, i) => ({ night: n.night, date: iso(addDays(start, n.night - 1)), near: n.near, stay: tier.nights[i].stay,
      options: n.options.map((o) => ({ _id: o._id, name: o.name, slug: o.slug, type: o.type, priceFrom: o.priceFrom, region: o.region?.name })) })),
    stays: stays.map((s) => ({ firstNight: s.firstNight, lastNight: s.lastNight, nights: s.nights, checkIn: iso(s.checkIn), checkOut: iso(s.checkOut), property: { _id: s.property._id, name: s.property.name, slug: s.property.slug } })),
    lines, buffer: tier.buffer, total: tier.total, settingsNote: settings.note,
  };
}

const newReference = () => {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return 'GB-' + Array.from(crypto.randomBytes(6), (b) => A[b % A.length]).join('');
};

const POP = [{ path: 'user', select: 'name email phone' }];
const present = (tb) => { const o = tb.toObject ? tb.toObject() : tb; return { ...o, statusLabel: LABEL[o.status] }; };

// Everyone who can moderate stays (admins and super admins) is told about a new trip booking.
async function adminIds() {
  const roles = await Role.find({ $or: [{ permissions: '*' }, { permissions: 'property:moderate' }] }).select('_id').lean();
  return (await User.find({ role: { $in: roles.map((r) => r._id) }, status: 'active' }).select('_id').lean()).map((u) => u._id);
}

async function create(user, input) {
  const dup = await TripBooking.findOne({ user: user._id, clientToken: input.clientToken }).populate(POP);
  if (dup) return { ...present(dup), duplicate: true };
  const q = await quote(input);
  const reference = newReference();
  try {
    const tb = await TripBooking.create({
      reference, user: user._id, clientToken: input.clientToken, routeName: q.route.name, routeSlug: q.route.slug, style: q.style, styleLabel: q.styleLabel, arrival: q.arrival,
      startDate: parseDay(q.startDate), endDate: parseDay(q.endDate), travellers: input.travellers, rooms: q.rooms, phone: input.phone, note: input.note || '',
      days: q.days.map((d) => ({ title: d.title, km: d.km, note: d.note, destinations: d.destinations.map((x) => x.name) })),
      lines: q.lines, buffer: q.buffer, total: q.total,
      stays: q.stays.map((s) => ({ firstNight: s.firstNight, lastNight: s.lastNight, checkIn: parseDay(s.checkIn), checkOut: parseDay(s.checkOut), property: s.property._id, propertyName: s.property.name })),
    });
    notifyMany(await adminIds(), { type: 'trip_booking', title: 'New trip booking', message: `${reference} · ${q.route.name} · ${user.name}`, link: '/admin/trip-bookings' });
    return present(await TripBooking.findById(tb._id).populate(POP));
  } catch (e) {
    if (e.code === 11000) { // a parallel identical submit won the race: return its booking
      const winner = await TripBooking.findOne({ user: user._id, clientToken: input.clientToken }).populate(POP);
      if (winner) return { ...present(winner), duplicate: true };
    }
    throw e;
  }
}

async function getMine(user, id) {
  const tb = await TripBooking.findOne({ _id: id, user: user._id }).populate(POP);
  if (!tb) throw ApiError.notFound('Trip booking not found');
  return present(tb);
}

async function listMine(user, query) {
  const p = parsePagination(query);
  const [items, total] = await Promise.all([TripBooking.find({ user: user._id }).populate(POP).sort('-createdAt').skip(p.skip).limit(p.limit), TripBooking.countDocuments({ user: user._id })]);
  return { items: items.map(present), meta: buildMeta(total, p) };
}

// Admin decision. Only a pending booking can be decided, and only once (atomic), so two admins cannot disagree.
async function decide(admin, id, outcome, note = '') {
  const tb = await TripBooking.findOneAndUpdate({ _id: id, status: 'pending' }, { $set: { status: outcome, adminNote: note, decidedBy: admin._id, decidedAt: new Date() } }, { returnDocument: 'after' }).populate(POP);
  if (!tb) {
    const cur = await TripBooking.findById(id).select('status');
    if (!cur) throw ApiError.notFound('Trip booking not found');
    throw ApiError.conflict(`This booking is already ${cur.status}`);
  }
  notify(tb.user._id, outcome === 'confirmed'
    ? { type: 'trip_confirmed', title: 'Congratulations! Your trip is booked', message: `${tb.routeName} (${tb.reference}) has been confirmed.`, link: '/dashboard/trip-bookings' }
    : { type: 'trip_rejected', title: 'Your trip booking was not approved', message: note || `${tb.routeName} (${tb.reference})`, link: '/dashboard/trip-bookings' });
  return present(tb);
}

async function cancel(user, id) {
  const tb = await TripBooking.findOneAndUpdate({ _id: id, user: user._id, status: { $in: ['pending', 'confirmed'] } }, { $set: { status: 'cancelled', cancelledAt: new Date() } }, { returnDocument: 'after' }).populate(POP);
  if (!tb) {
    const cur = await TripBooking.findOne({ _id: id, user: user._id }).select('status');
    if (!cur) throw ApiError.notFound('Trip booking not found');
    throw ApiError.conflict(`This booking is already ${cur.status}`);
  }
  return present(tb);
}

// Admin: every trip booking, newest first.
async function listAll(query) {
  const p = parsePagination(query);
  const filter = { ...(query.status && { status: query.status }) };
  if (query.q) {
    const rx = new RegExp(String(query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const users = await User.find({ $or: [{ name: rx }, { email: rx }] }).select('_id').lean();
    filter.$or = [{ reference: rx }, { user: { $in: users.map((u) => u._id) } }];
  }
  const [items, total] = await Promise.all([TripBooking.find(filter).populate(POP).sort('-createdAt').skip(p.skip).limit(p.limit), TripBooking.countDocuments(filter)]);
  return { items: items.map(present), meta: buildMeta(total, p) };
}

module.exports = { quote, create, getMine, listMine, decide, cancel, listAll };
