const PlannerSettings = require('../models/PlannerSettings');
const TripRoute = require('../models/TripRoute');
const Property = require('../models/Property');
const Room = require('../models/Room');
const TourPackage = require('../models/TourPackage');
const Agency = require('../models/Agency');
const ApiError = require('../utils/ApiError');

// ---------- rates (admin managed) ----------
async function getSettings() {
  return (await PlannerSettings.findOne({ key: 'main' }).lean()) || (await PlannerSettings.create({ key: 'main' })).toObject();
}
async function updateSettings(patch) {
  return PlannerSettings.findOneAndUpdate({ key: 'main' }, { $set: patch }, { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }).lean();
}

// ---------- stay prices (admin managed) ----------
// Every approved, published stay with its rooms, so admins can update the prices the planner (and bookings) use.
async function listStayPrices() {
  const props = await Property.find({ status: 'published', verification: 'approved' }).select('name slug type priceFrom region').populate('region', 'name').sort('name').lean();
  const rooms = await Room.find({ property: { $in: props.map((p) => p._id) } }).select('property name type capacity pricePerNight totalUnits active').sort('pricePerNight').lean();
  return props.map((p) => ({ ...p, rooms: rooms.filter((r) => String(r.property) === String(p._id)) }));
}
async function updateRoomPrice(roomId, { pricePerNight, active }) {
  const room = await Room.findById(roomId);
  if (!room) throw ApiError.notFound('Room not found');
  if (pricePerNight !== undefined) room.pricePerNight = pricePerNight;
  if (active !== undefined) room.active = active;
  await room.save();
  const [min] = await Room.find({ property: room.property, active: true }).sort('pricePerNight').limit(1).lean();
  await Property.updateOne({ _id: room.property }, { priceFrom: min ? min.pricePerNight : null });
  return { room: room.toObject(), priceFrom: min ? min.pricePerNight : null };
}

// ---------- the budget planner ----------
const km = ([lng1, lat1], [lng2, lat2]) => Math.hypot((lng1 - lng2) * 111.32 * Math.cos(((lat1 + lat2) / 2) * Math.PI / 180), (lat1 - lat2) * 110.57);

// Cheapest way to carry the group: one vehicle type, as many as needed.
function pickVehicle(vehicles, travellers, days, totalKm) {
  let best = null;
  for (const v of vehicles) {
    const count = Math.ceil(travellers / v.seats);
    const cost = count * (v.perDay * days + v.perKm * totalKm);
    if (!best || cost < best.cost) best = { name: v.name, seats: v.seats, count, cost };
  }
  return best || { name: 'Own transport', count: 0, cost: 0 };
}

// For each night, the stays near where that day ends. Economy takes the cheapest, comfort the dearest, standard the middle one.
function nightsFor(route, stays, radius) {
  let at = null;
  return route.days.slice(0, -1).map((d, i) => {
    const last = [...d.destinations].reverse().find((x) => x?.location?.coordinates);
    if (last) at = last.location.coordinates;
    if (!at) return { night: i + 1, near: null, options: [] };
    const ranked = stays.map((s) => ({ s, dist: km(s.location.coordinates, at) })).sort((a, b) => a.dist - b.dist);
    const close = ranked.filter((x) => x.dist <= radius);
    const options = (close.length ? close : ranked.slice(0, 1)).map((x) => x.s).sort((a, b) => a.priceFrom - b.priceFrom);
    return { night: i + 1, near: last?.name || null, options };
  });
}
const pickStay = (options, style) => (!options.length ? null
  : style === 'economy' ? options[0] : style === 'comfort' ? options[options.length - 1] : options[Math.floor((options.length - 1) / 2)]);

function priceRoute(route, nights, settings, { travellers, arrival }) {
  const days = route.days.length;
  const totalKm = route.days.reduce((s, d) => s + (d.km || 0), 0);
  const extras = route.days.reduce((s, d) => s + (d.extraCost || 0), 0);
  const rooms = Math.ceil(travellers / settings.peoplePerRoom);
  const vehicle = pickVehicle(settings.vehicles, travellers, days, totalKm);
  const arr = settings.arrival.find((a) => a.key === arrival);
  return settings.styles.map((st) => {
    const chosen = nights.map((n) => ({ night: n.night, near: n.near, stay: pickStay(n.options, st.key) }));
    const lines = [
      { key: 'stay', label: 'Hotels', amount: chosen.reduce((s, n) => s + (n.stay?.priceFrom || 0), 0) * rooms, note: `${nights.length} night(s) × ${rooms} room(s)` },
      { key: 'transport', label: 'Transport', amount: vehicle.cost, note: `${vehicle.count} × ${vehicle.name}, ${days} day(s), about ${totalKm} km` },
      { key: 'food', label: 'Food', amount: st.foodPerPersonPerDay * days * travellers, note: `${days} day(s) × ${travellers} traveller(s)` },
      { key: 'activities', label: 'Entry fees & activities', amount: st.activitiesPerPersonPerDay * days * travellers + extras, note: extras ? 'includes jeeps/boats on the route' : `${travellers} traveller(s)` },
      ...(arr ? [{ key: 'arrival', label: 'Getting there and back', amount: arr.perPerson * travellers, note: arr.label }] : []),
    ];
    const subtotal = lines.reduce((s, l) => s + l.amount, 0);
    const buffer = Math.round(subtotal * settings.bufferPercent / 100);
    const total = subtotal + buffer;
    return {
      style: st.key, label: st.label, description: st.description, lines, buffer, total, perPerson: Math.round(total / travellers), missingStays: chosen.filter((n) => !n.stay).length,
      nights: chosen.map((n) => ({ night: n.night, near: n.near, stay: n.stay && { _id: n.stay._id, name: n.stay.name, slug: n.stay.slug, type: n.stay.type, priceFrom: n.stay.priceFrom, region: n.stay.region?.name } })),
    };
  });
}

/**
 * Budget-first suggestions: every published route that fits the traveller's days (and interests), priced in three styles.
 * input: { budget, days, travellers, interests[], style?, arrival?: 'none'|'road'|'air' }
 */
async function generate({ budget, days, travellers = 2, interests = [], style, arrival = 'none' }) {
  const settings = await getSettings();
  const filter = { status: 'published', ...(days && { [`days.${days}`]: { $exists: false } }) }; // route length <= requested days
  let routes = await TripRoute.find(filter).populate({ path: 'days.destinations', match: { status: 'published' }, select: 'name slug images location region' }).sort('order name').lean();
  if (interests.length) {
    const matching = routes.filter((r) => r.interests.some((i) => interests.includes(i)));
    if (matching.length) routes = matching;
  }
  const stays = await Property.find({ status: 'published', verification: 'approved', priceFrom: { $gt: 0 } }).select('name slug type priceFrom location region').populate('region', 'name').lean();

  const options = routes.map((r) => {
    r.days.forEach((d) => { d.destinations = d.destinations.filter(Boolean); });
    const tiers = priceRoute(r, nightsFor(r, stays, settings.stayRadiusKm), settings, { travellers, arrival }).filter((t) => !style || t.style === style);
    const fitting = tiers.filter((t) => !budget || t.total <= budget);
    const recommended = fitting.length ? fitting[fitting.length - 1].style : null; // the most comfortable style that fits
    return {
      route: { _id: r._id, name: r.name, slug: r.slug, summary: r.summary, startPoint: r.startPoint, bestMonths: r.bestMonths, interests: r.interests,
        image: r.images[0] || r.days.flatMap((d) => d.destinations).find((x) => x.images?.length)?.images[0] || '',
        days: r.days.map((d) => ({ title: d.title, km: d.km, note: d.note, extraCost: d.extraCost, destinations: d.destinations.map((x) => ({ _id: x._id, name: x.name, slug: x.slug })) })) },
      tiers, recommended, cheapest: Math.min(...tiers.map((t) => t.total)),
      matchedInterests: r.interests.filter((i) => interests.includes(i)).length,
    };
  });
  // Fitting routes first; among them longer routes (closer to the days asked for) and better interest matches first.
  options.sort((a, b) => (!!b.recommended - !!a.recommended) || (b.matchedInterests - a.matchedInterests) || (b.route.days.length - a.route.days.length) || (a.cheapest - b.cheapest));

  // Guided tours that fit the same budget, as an alternative.
  const agencies = await Agency.find({ verification: 'approved' }).distinct('_id');
  const tours = await TourPackage.find({ status: 'published', agency: { $in: agencies }, departureDate: { $gte: new Date() }, availableSeats: { $gte: travellers },
    ...(days && { durationDays: { $lte: days } }), ...(budget && { price: { $lte: Math.floor(budget / travellers) } }) })
    .select('title slug price durationDays departureDate images availableSeats').populate('agency', 'name slug').sort({ durationDays: -1, price: 1 }).limit(6).lean();

  return { options, tours, settings: { note: settings.note, styles: settings.styles.map(({ key, label, description }) => ({ key, label, description })), arrival: settings.arrival } };
}

module.exports = { getSettings, updateSettings, listStayPrices, updateRoomPrice, generate, nightsFor, priceRoute };
