const { properties, rooms, bookings, inventory } = require('../repositories/accommodationRepositories');
const { notify } = require('./notificationService');
const ApiError = require('../utils/ApiError');
const { parseDay, today, nightsBetween, eachNight } = require('../utils/dates');
const { parsePagination, buildMeta } = require('../utils/pagination');
const { MAX_STAY_NIGHTS } = require('../constants/accommodation');

function parseStay({ checkIn, checkOut }) {
  const a = parseDay(checkIn);
  const b = parseDay(checkOut);
  if (!a || !b) throw ApiError.badRequest('Dates must be valid, in YYYY-MM-DD format');
  if (a < today()) throw ApiError.badRequest('Check-in cannot be in the past');
  const nights = nightsBetween(a, b);
  if (nights < 1) throw ApiError.badRequest('Check-out must be after check-in');
  if (nights > MAX_STAY_NIGHTS) throw ApiError.badRequest(`Stays are limited to ${MAX_STAY_NIGHTS} nights`);
  return { checkIn: a, checkOut: b, nights };
}

const unitsFor = (guests, capacity) => Math.ceil(guests / capacity);

async function publicPropertyBySlug(slug) {
  const prop = await properties.findPublicBySlug(slug);
  if (!prop) throw ApiError.notFound('Property not found');
  return prop;
}

// What can be booked for these dates, per room.
async function availability(slug, query) {
  const stay = parseStay(query);
  const guests = Number(query.guests) || 1;
  const prop = await publicPropertyBySlug(slug);
  const list = await rooms.byProperty(prop._id, { activeOnly: true });
  const peak = await inventory.peakBooked(list.map((r) => r._id), stay.checkIn, stay.checkOut);
  return {
    checkIn: query.checkIn, checkOut: query.checkOut, nights: stay.nights,
    rooms: list.map((r) => {
      const available = Math.max(r.totalUnits - (peak.get(String(r._id)) || 0), 0);
      const unitsNeeded = unitsFor(guests, r.capacity);
      return { roomId: r._id, name: r.name, available, unitsNeeded, fits: available >= unitsNeeded,
        pricePerNight: r.pricePerNight, total: r.pricePerNight * stay.nights * unitsNeeded };
    }),
  };
}

// Tourist submits a request. Inventory is only held when the owner accepts.
async function request(user, data) {
  const stay = parseStay(data);
  const room = await rooms.findById(data.room);
  if (!room || !room.active) throw ApiError.notFound('Room not available');
  const prop = await properties.findById(room.property);
  if (!prop || prop.status !== 'published' || prop.verification !== 'approved') throw ApiError.notFound('Property not available');
  const minUnits = unitsFor(data.guests, room.capacity);
  const units = Math.max(data.units || minUnits, minUnits);
  if (units > room.totalUnits) throw ApiError.badRequest('Not enough rooms of this type for that many guests');
  const peak = (await inventory.peakBooked([room._id], stay.checkIn, stay.checkOut)).get(String(room._id)) || 0;
  if (room.totalUnits - peak < units) throw ApiError.conflict('Not available for those dates');
  const created = await bookings.create({
    room: room._id, property: prop._id, guest: user._id, ...stay, units, guests: data.guests,
    pricePerNight: room.pricePerNight, totalPrice: room.pricePerNight * stay.nights * units, phone: data.phone, guestNote: data.note,
  });
  notify(prop.owner, { type: 'stay_request', title: 'New stay request', message: `${room.name} at ${prop.name}`, link: '/hotel/bookings' });
  return created;
}

async function loadBooking(id) {
  const b = await bookings.findById(id);
  if (!b) throw ApiError.notFound('Booking not found');
  return b;
}
async function assertPropertyOwner(user, booking) {
  const prop = await properties.findById(booking.property);
  if (!prop || String(prop.owner) !== String(user._id)) throw ApiError.forbidden('This booking is not for your property');
}

// Owner accepts: atomically reserve every night, then flip status. Either both happen or neither.
async function accept(user, id, note = '') {
  const b = await loadBooking(id);
  await assertPropertyOwner(user, b);
  if (b.status !== 'requested') throw ApiError.conflict(`Booking is already ${b.status}`);
  const room = await rooms.findById(b.room);
  if (!room) throw ApiError.conflict('Room no longer exists');
  if (b.checkIn < today()) throw ApiError.badRequest('Check-in date has passed');
  const nights = eachNight(b.checkIn, b.checkOut);
  if (!(await inventory.reserve(room._id, nights, b.units, room.totalUnits))) throw ApiError.conflict('Not enough availability left for those dates');
  const before = await bookings.transition(id, ['requested'], { status: 'accepted', reserved: true, ownerNote: note });
  if (!before) { await inventory.release(room._id, nights, b.units); throw ApiError.conflict('Booking changed while accepting'); }
  notify(b.guest, { type: 'stay_accepted', title: 'Stay request accepted', message: 'Your stay request was accepted.', link: '/dashboard/stays' });
  return bookings.findById(id);
}

async function reject(user, id, note = '') {
  const b = await loadBooking(id);
  await assertPropertyOwner(user, b);
  if (!(await bookings.transition(id, ['requested'], { status: 'rejected', ownerNote: note }))) throw ApiError.conflict(`Booking is already ${b.status}`);
  notify(b.guest, { type: 'stay_rejected', title: 'Stay request declined', message: note || 'The property could not accept your request.', link: '/dashboard/stays' });
  return bookings.findById(id);
}

// Guest or owner cancels; accepted bookings give their nights back.
async function cancel(user, id, note = '') {
  const b = await loadBooking(id);
  const isGuest = String(b.guest) === String(user._id);
  if (!isGuest) await assertPropertyOwner(user, b);
  if (b.checkIn < today() && b.status === 'accepted') throw ApiError.badRequest('Stay has already started');
  const set = { status: 'cancelled', reserved: false };
  if (!isGuest && note) set.ownerNote = note;
  const before = await bookings.transition(id, ['requested', 'accepted'], set);
  if (!before) throw ApiError.conflict(`Booking is already ${b.status}`);
  if (before.reserved) await inventory.release(before.room, eachNight(before.checkIn, before.checkOut), before.units);
  if (isGuest) { const prop = await properties.findById(b.property); notify(prop?.owner, { type: 'stay_cancelled', title: 'Stay request cancelled', message: 'A guest cancelled their request.', link: '/hotel/bookings' }); }
  else notify(b.guest, { type: 'stay_cancelled', title: 'Stay cancelled by the property', message: note, link: '/dashboard/stays' });
  return bookings.findById(id);
}

async function listMine(user, query) {
  const p = parsePagination(query);
  const filter = { guest: user._id, ...(query.status && { status: query.status }) };
  const { items, total } = await bookings.list({ filter, ...p });
  return { items, meta: buildMeta(total, p) };
}

async function listForOwner(user, query) {
  const p = parsePagination(query);
  const owned = await properties.list({ filter: { owner: user._id }, sort: '_id', skip: 0, limit: 500, populate: [] });
  const ids = owned.items.map((x) => x._id);
  const filter = { property: query.property ? { $in: ids.filter((i) => String(i) === query.property) } : { $in: ids }, ...(query.status && { status: query.status }) };
  const { items, total } = await bookings.list({ filter, ...p });
  return { items, meta: buildMeta(total, p) };
}

module.exports = { availability, request, accept, reject, cancel, listMine, listForOwner };
