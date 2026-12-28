const crypto = require('crypto');
const TripBooking = require('../models/TripBooking');
const TripRoute = require('../models/TripRoute');
const Property = require('../models/Property');
const budget = require('./budgetPlannerService');
const roomBookings = require('./roomBookingService');
const { rooms, inventory } = require('../repositories/accommodationRepositories');
const { parseDay, today } = require('../utils/dates');
const { parsePagination, buildMeta } = require('../utils/pagination');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');

const DAY = 86400000;
const addDays = (d, n) => new Date(d.getTime() + n * DAY);
const iso = (d) => d.toISOString().slice(0, 10);
const ESTIMATED = new Set(['transport', 'food', 'activities', 'arrival']); // never booked through the site
const LABEL = { requested: 'Pending', accepted: 'Accepted', rejected: 'Rejected', cancelled: 'Cancelled' };

async function loadRoute(slug) {
  const r = await TripRoute.findOne({ slug, status: 'published' })
    .populate({ path: 'days.destinations', match: { status: 'published' }, select: 'name slug location region' }).lean();
  if (!r) throw ApiError.notFound('This trip is no longer available');
  r.days.forEach((d) => { d.destinations = d.destinations.filter(Boolean); });
  return r;
}
const stayPool = () => Property.find({ status: 'published', verification: 'approved', priceFrom: { $gt: 0 } })
  .select('name slug type priceFrom location region').populate('region', 'name').lean();

// Cheapest active room of a property that can take the whole group for these dates. Same rule the stay page uses.
async function chooseRoom(propertyId, travellers, roomsWanted, checkIn, checkOut) {
  const list = await rooms.byProperty(propertyId, { activeOnly: true });
  const peak = await inventory.peakBooked(list.map((r) => r._id), checkIn, checkOut);
  for (const r of list) {
    const units = Math.max(roomsWanted, Math.ceil(travellers / r.capacity));
    if (units <= r.totalUnits && r.totalUnits - (peak.get(String(r._id)) || 0) >= units) return { room: r, units };
  }
  return null;
}

/**
 * Prices a trip and checks every hotel for the dates. Everything comes from the database and the admin rates,
 * never from the browser. input: { route, style, startDate, travellers, arrival, stays: { [night]: propertyId } }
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
  const roomsWanted = Math.ceil(travellers / settings.peoplePerRoom);

  // One request per hotel: consecutive nights at the same hotel are booked together.
  const segments = [];
  for (const n of tier.nights) {
    const last = segments[segments.length - 1];
    if (!n.stay) continue;
    if (last && last.lastNight === n.night - 1 && String(last.property._id) === String(n.stay._id)) last.lastNight = n.night;
    else segments.push({ firstNight: n.night, lastNight: n.night, property: n.stay });
  }
  for (const s of segments) {
    s.nights = s.lastNight - s.firstNight + 1;
    s.checkIn = addDays(start, s.firstNight - 1);
    s.checkOut = addDays(s.checkIn, s.nights);
    const pick = await chooseRoom(s.property._id, travellers, roomsWanted, s.checkIn, s.checkOut);
    s.room = pick?.room || null; s.units = pick?.units || 0;
    s.cost = pick ? pick.room.pricePerNight * s.nights * pick.units : null;
    s.available = !!pick;
  }

  const lines = tier.lines.map((l) => ({ ...l, estimate: ESTIMATED.has(l.key) }));
  const stayLine = lines.find((l) => l.key === 'stay');
  if (stayLine && segments.length && segments.every((s) => s.available)) {
    stayLine.amount = segments.reduce((a, s) => a + s.cost, 0);
    stayLine.note = `${nights.length} night(s), requested from the hotels below at their listed room prices`;
  }
  const subtotal = lines.reduce((a, l) => a + l.amount, 0);
  const bufferAmount = Math.round(subtotal * settings.bufferPercent / 100);
  const total = subtotal + bufferAmount;
  return {
    route: { name: route.name, slug: route.slug, startPoint: route.startPoint },
    style: tier.style, styleLabel: tier.label, arrival, startDate: iso(start), endDate: iso(addDays(start, route.days.length - 1)),
    travellers, rooms: roomsWanted,
    days: route.days.map((d, i) => ({ day: i + 1, date: iso(addDays(start, i)), title: d.title, km: d.km, note: d.note, destinations: d.destinations.map((x) => ({ name: x.name, slug: x.slug })) })),
    nights: nights.map((n, i) => {
      const chosen = tier.nights[i].stay;
      return { night: n.night, date: iso(addDays(start, n.night - 1)), near: n.near, stay: chosen,
        options: n.options.map((o) => ({ _id: o._id, name: o.name, slug: o.slug, type: o.type, priceFrom: o.priceFrom, region: o.region?.name })) };
    }),
    segments: segments.map((s) => ({ firstNight: s.firstNight, lastNight: s.lastNight, nights: s.nights, checkIn: iso(s.checkIn), checkOut: iso(s.checkOut),
      property: { _id: s.property._id, name: s.property.name, slug: s.property.slug }, available: s.available, room: s.room && { name: s.room.name, pricePerNight: s.room.pricePerNight }, units: s.units, cost: s.cost })),
    lines, buffer: bufferAmount, total, allAvailable: segments.every((s) => s.available), settingsNote: settings.note,
    _internal: { segments, tier, route, roomsWanted },
  };
}
const publicQuote = ({ _internal, ...q }) => q;

const newReference = () => {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return 'GB-' + Array.from(crypto.randomBytes(6), (b) => A[b % A.length]).join('');
};

async function cancelQuietly(user, bookingId) {
  try { await roomBookings.cancel(user, bookingId); } catch (e) { logger.error(`trip rollback could not cancel ${bookingId}: ${e.message}`); }
}

const guestNote = (ref, routeName, s, note) =>
  `Trip ${ref} (${routeName}), night${s.firstNight === s.lastNight ? '' : 's'} ${s.firstNight === s.lastNight ? s.firstNight : `${s.firstNight}-${s.lastNight}`}.${note ? ' ' + note : ''}`.slice(0, 500);

const POP = [{ path: 'stays.roomBooking', select: 'status ownerNote totalPrice units nights guests' }, { path: 'user', select: 'name email phone' }];

function present(tb) {
  const o = tb.toObject ? tb.toObject() : tb;
  const stays = o.stays.map((s) => {
    const status = s.roomBooking?.status || 'requested';
    return { ...s, roomBooking: undefined, status, statusLabel: LABEL[status], ownerNote: s.roomBooking?.ownerNote || '', cost: s.roomBooking?.totalPrice ?? null, units: s.roomBooking?.units, bookingId: s.roomBooking?._id };
  });
  let overall;
  if (o.cancelledAt) overall = 'cancelled';
  else if (!stays.length) overall = 'no_hotels';
  else if (stays.some((s) => ['rejected', 'cancelled'].includes(s.status))) overall = 'needs_attention';
  else if (stays.every((s) => s.status === 'accepted')) overall = 'confirmed';
  else overall = 'pending';
  const OVERALL = { cancelled: 'Cancelled', no_hotels: 'Saved (no hotels to confirm)', needs_attention: 'Needs your attention', confirmed: 'Confirmed', pending: 'Pending' };
  return { ...o, stays, status: overall, statusLabel: OVERALL[overall] };
}
const load = (id) => TripBooking.findById(id).populate(POP);

async function create(user, input) {
  const dup = await TripBooking.findOne({ user: user._id, clientToken: input.clientToken }).populate(POP);
  if (dup) return { ...present(dup), duplicate: true };

  const q = await quote(input);
  const { segments } = q._internal;
  const unavailable = q.segments.filter((s) => !s.available);
  if (unavailable.length) throw new ApiError(409, 'Some hotels are not available for your dates. Choose another hotel for those nights.', unavailable.map((s) => ({ nights: [s.firstNight, s.lastNight], hotel: s.property.name })));

  const reference = newReference();
  const made = [];
  try {
    for (const s of segments) {
      try {
        const rb = await roomBookings.request(user, { room: s.room._id, checkIn: iso(s.checkIn), checkOut: iso(s.checkOut), guests: input.travellers, units: s.units, phone: input.phone, note: guestNote(reference, q.route.name, s, input.note) });
        made.push({ s, rb });
      } catch (e) {
        if (e.status === 409 || e.status === 404) throw new ApiError(409, `${s.property.name} is no longer available for those dates. Choose another hotel for those nights.`, [{ nights: [s.firstNight, s.lastNight], hotel: s.property.name }]);
        throw e;
      }
    }
    const tb = await TripBooking.create({
      reference, user: user._id, clientToken: input.clientToken, routeName: q.route.name, routeSlug: q.route.slug, style: q.style, styleLabel: q.styleLabel, arrival: q.arrival,
      startDate: parseDay(q.startDate), endDate: parseDay(q.endDate), travellers: input.travellers, rooms: q.rooms, phone: input.phone, note: input.note || '',
      days: q.days.map((d) => ({ title: d.title, km: d.km, note: d.note, destinations: d.destinations.map((x) => x.name) })),
      lines: q.lines, buffer: q.buffer, total: q.total,
      stays: made.map(({ s, rb }) => ({ firstNight: s.firstNight, lastNight: s.lastNight, checkIn: s.checkIn, checkOut: s.checkOut, property: s.property._id, propertyName: s.property.name, roomBooking: rb._id })),
    });
    return present(await load(tb._id));
  } catch (e) {
    for (const { rb } of made) await cancelQuietly(user, rb._id);
    if (e.code === 11000) { // a parallel identical submit won the race: return its booking
      const winner = await TripBooking.findOne({ user: user._id, clientToken: input.clientToken }).populate(POP);
      if (winner) return { ...present(winner), duplicate: true };
    }
    throw e;
  }
}

async function owned(user, id) {
  const tb = await load(id);
  if (!tb || String(tb.user._id) !== String(user._id)) throw ApiError.notFound('Trip booking not found');
  return tb;
}
const getMine = async (user, id) => present(await owned(user, id));

async function listMine(user, query) {
  const p = parsePagination(query);
  const [items, total] = await Promise.all([TripBooking.find({ user: user._id }).populate(POP).sort('-createdAt').skip(p.skip).limit(p.limit), TripBooking.countDocuments({ user: user._id })]);
  return { items: items.map(present), meta: buildMeta(total, p) };
}

// The traveller picks another hotel for a night whose request was rejected or cancelled.
async function replaceStay(user, id, index, propertyId) {
  const tb = await owned(user, id);
  if (tb.cancelledAt) throw ApiError.conflict('This trip booking was cancelled');
  const stay = tb.stays[index];
  if (!stay) throw ApiError.notFound('Hotel stay not found');
  const old = stay.roomBooking?.status;
  if (!['rejected', 'cancelled'].includes(old)) throw ApiError.conflict('Only a rejected or cancelled hotel can be replaced');
  if (String(stay.property) === String(propertyId)) throw ApiError.badRequest('Please choose a different hotel');
  if (stay.checkIn < today()) throw ApiError.badRequest('These dates have already started');

  const [route, settings, pool] = await Promise.all([loadRoute(tb.routeSlug), budget.getSettings(), stayPool()]);
  const nights = budget.nightsFor(route, pool, settings.stayRadiusKm);
  let chosen = null;
  for (let n = stay.firstNight; n <= stay.lastNight; n++) {
    chosen = nights[n - 1]?.options.find((o) => String(o._id) === String(propertyId));
    if (!chosen) throw ApiError.badRequest('That hotel is not an option for these nights');
  }
  const pick = await chooseRoom(chosen._id, tb.travellers, tb.rooms, stay.checkIn, stay.checkOut);
  if (!pick) throw ApiError.conflict(`${chosen.name} is not available for those dates. Please choose another hotel.`);
  const rb = await roomBookings.request(user, { room: pick.room._id, checkIn: iso(stay.checkIn), checkOut: iso(stay.checkOut), guests: tb.travellers, units: pick.units, phone: tb.phone,
    note: guestNote(tb.reference, tb.routeName, stay, tb.note) });

  const oldCost = stay.roomBooking?.totalPrice || 0;
  stay.history.push({ propertyName: stay.propertyName, status: old });
  Object.assign(stay, { property: chosen._id, propertyName: chosen.name, roomBooking: rb._id });
  const line = tb.lines.find((l) => l.key === 'stay');
  if (line) line.amount = Math.max(0, line.amount - oldCost + rb.totalPrice);
  const subtotal = tb.lines.reduce((a, l) => a + l.amount, 0);
  tb.buffer = Math.round(subtotal * settings.bufferPercent / 100);
  tb.total = subtotal + tb.buffer;
  tb.markModified('lines');
  await tb.save();
  return present(await load(tb._id));
}

async function cancel(user, id) {
  const tb = await owned(user, id);
  if (tb.cancelledAt) throw ApiError.conflict('Already cancelled');
  const blocked = [];
  for (const s of tb.stays) {
    if (!['requested', 'accepted'].includes(s.roomBooking?.status)) continue;
    try { await roomBookings.cancel(user, s.roomBooking._id); } catch (e) { blocked.push(`${s.propertyName}: ${e.message}`); }
  }
  if (blocked.length) throw ApiError.conflict(`Could not cancel every hotel (${blocked.join('; ')})`);
  tb.cancelledAt = new Date();
  await tb.save();
  return present(await load(tb._id));
}

// Admin: newest 500 trip bookings, filtered by derived status.
async function listAll(query) {
  const p = parsePagination(query);
  const all = (await TripBooking.find({}).populate(POP).sort('-createdAt').limit(500)).map(present);
  const rows = all.filter((t) => (!query.status || t.status === query.status) && (!query.q || `${t.reference} ${t.user?.name} ${t.user?.email}`.toLowerCase().includes(String(query.q).toLowerCase())));
  return { items: rows.slice(p.skip, p.skip + p.limit), meta: buildMeta(rows.length, p) };
}

module.exports = { quote: async (i) => publicQuote(await quote(i)), create, getMine, listMine, replaceStay, cancel, listAll };
