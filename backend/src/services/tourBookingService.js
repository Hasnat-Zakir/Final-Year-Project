const { bookings, seats, payments } = require('../repositories/bookingRepositories');
const Agency = require('../models/Agency');
const { getOwned } = require('./agencyService');
const ApiError = require('../utils/ApiError');
const { today } = require('../utils/dates');
const { parsePagination, buildMeta } = require('../utils/pagination');
const { hasPermission } = require('../middlewares/auth');
const { notify, toAgencyOwner } = require('./notificationService');

const PAYMENT_WINDOW_MS = (Number(process.env.PAYMENT_WINDOW_HOURS) || 48) * 3600 * 1000;

async function load(id) {
  const b = await bookings.findById(id);
  if (!b) throw ApiError.notFound('Booking not found');
  return b;
}

const isAgencyOwner = async (user, booking) => {
  if (user.role.name !== 'agency') return false;
  const a = await Agency.findOne({ owner: user._id }).select('_id').lean();
  return !!a && String(a._id) === String(booking.agency);
};
async function assertAgency(user, booking) {
  if (!(await isAgencyOwner(user, booking))) throw ApiError.forbidden('This booking is not for your agency');
}

// Tourist requests seats. Nothing is deducted until the agency accepts.
async function request(user, data) {
  const pkg = await seats.findPackage(data.package);
  const agency = pkg && (await Agency.findById(pkg.agency).select('verification').lean());
  if (!pkg || pkg.status !== 'published' || agency?.verification !== 'approved') throw ApiError.notFound('Package not available');
  if (pkg.departureDate < today()) throw ApiError.badRequest('This tour has already departed');
  if (data.travellers.length !== data.seats) throw ApiError.badRequest('Provide one traveller entry per seat');
  if (pkg.availableSeats < data.seats) throw ApiError.conflict(`Only ${pkg.availableSeats} seat(s) left`);
  if (await bookings.hasActive(user._id, pkg._id)) throw ApiError.conflict('You already have an active booking for this tour');
  const created = await bookings.create({
    package: pkg._id, agency: pkg.agency, tourist: user._id, seats: data.seats, travellers: data.travellers, phone: data.phone, note: data.note,
    pricePerPerson: pkg.price, totalAmount: pkg.price * data.seats,
  });
  toAgencyOwner(pkg.agency, { type: 'booking_request', title: 'New booking request', message: `${data.seats} seat(s) on ${pkg.title}`, link: '/agency/bookings' });
  return created;
}

async function getOne(user, id) {
  const b = await load(id);
  const allowed = String(b.tourist) === String(user._id) || (await isAgencyOwner(user, b)) || hasPermission(user, 'booking:read:any');
  if (!allowed) throw ApiError.forbidden();
  return { ...(await bookings.getDetailed(id)), payments: await payments.byBooking(id) };
}

async function listMine(user, query) {
  const p = parsePagination(query);
  const filter = { tourist: user._id, ...(query.status && { status: query.status }) };
  const { items, total } = await bookings.list({ filter, ...p });
  return { items, meta: buildMeta(total, p) };
}

async function listForAgency(user, query) {
  const agency = await getOwned(user);
  const p = parsePagination(query);
  const filter = { agency: agency._id, ...(query.status && { status: query.status }), ...(query.package && { package: query.package }) };
  const { items, total } = await bookings.list({ filter, ...p });
  return { items, meta: buildMeta(total, p) };
}

async function listAll(query) {
  const p = parsePagination(query);
  const filter = { ...(query.status && { status: query.status }), ...(query.paymentStatus && { paymentStatus: query.paymentStatus }) };
  const { items, total } = await bookings.list({ filter, ...p });
  return { items, meta: buildMeta(total, p) };
}

// Agency accepts: atomically deduct seats, then flip status and start the payment window.
async function accept(user, id, note = '') {
  const b = await load(id);
  await assertAgency(user, b);
  if (b.status !== 'requested') throw ApiError.conflict(`Booking is already ${b.status}`);
  const pkg = await seats.findPackage(b.package);
  if (!pkg || pkg.departureDate < today()) throw ApiError.badRequest('This tour has already departed');
  if (!(await seats.reserve(b.package, b.seats))) throw ApiError.conflict('Not enough seats left to accept this booking');
  const now = new Date();
  const before = await bookings.transition(id, { status: 'requested' }, {
    status: 'accepted', seatsHeld: true, acceptedAt: now, paymentDeadline: new Date(now.getTime() + PAYMENT_WINDOW_MS), agencyNote: note,
  });
  if (!before) { await seats.release(b.package, b.seats); throw ApiError.conflict('Booking changed while accepting'); }
  notify(b.tourist, { type: 'booking_accepted', title: 'Booking accepted', message: 'Your seats are held. Complete payment before the deadline.', link: '/dashboard/bookings' });
  return bookings.getDetailed(id);
}

async function reject(user, id, note = '') {
  const b = await load(id);
  await assertAgency(user, b);
  if (!(await bookings.transition(id, { status: 'requested' }, { status: 'rejected', agencyNote: note }))) throw ApiError.conflict(`Booking is already ${b.status}`);
  notify(b.tourist, { type: 'booking_rejected', title: 'Booking declined', message: note || 'The agency could not accept your request.', link: '/dashboard/bookings' });
  return bookings.getDetailed(id);
}

// Either party cancels. Blocked while a payment awaits review so money is never left unresolved.
async function cancel(user, id, note = '') {
  const b = await load(id);
  const byAgency = !(String(b.tourist) === String(user._id));
  if (byAgency) await assertAgency(user, b);
  if (b.paymentStatus === 'pending_verification') throw ApiError.conflict('A payment is awaiting verification. Resolve it (verify or reject) before cancelling.');
  if (['accepted', 'confirmed'].includes(b.status)) {
    const pkg = await seats.findPackage(b.package);
    if (pkg && pkg.departureDate < today()) throw ApiError.badRequest('The tour has already departed');
  }
  const before = await bookings.transition(id, { status: { $in: ['requested', 'accepted', 'confirmed'] }, paymentStatus: { $ne: 'pending_verification' } },
    { status: 'cancelled', seatsHeld: false, cancelledBy: byAgency ? 'agency' : 'tourist', ...(byAgency && note && { agencyNote: note }) });
  if (!before) throw ApiError.conflict(`Booking cannot be cancelled (it is ${b.status})`);
  if (before.seatsHeld) await seats.release(before.package, before.seats);
  if (byAgency) notify(b.tourist, { type: 'booking_cancelled', title: 'Booking cancelled by the agency', message: note, link: '/dashboard/bookings' });
  else toAgencyOwner(b.agency, { type: 'booking_cancelled', title: 'Booking cancelled by the tourist', message: '', link: '/agency/bookings' });
  return bookings.getDetailed(id);
}

async function complete(user, id) {
  const b = await load(id);
  await assertAgency(user, b);
  const pkg = await seats.findPackage(b.package);
  if (pkg.returnDate > today()) throw ApiError.badRequest('The tour has not finished yet');
  if (!(await bookings.transition(id, { status: 'confirmed' }, { status: 'completed' }))) throw ApiError.conflict('Only confirmed bookings can be completed');
  return bookings.getDetailed(id);
}

// Scheduled job: release seats held by accepted bookings that were never paid within the window.
async function expireUnpaid(now = new Date()) {
  let n = 0;
  for (const { _id } of await bookings.expiredHolds(now)) {
    const before = await bookings.transition(_id, { status: 'accepted', paymentStatus: { $in: ['unpaid', 'rejected'] }, paymentDeadline: { $lte: now } },
      { status: 'cancelled', seatsHeld: false, cancelledBy: 'system', agencyNote: 'Cancelled automatically: payment not received in time.' });
    if (before) {
      if (before.seatsHeld) await seats.release(before.package, before.seats);
      notify(before.tourist, { type: 'booking_expired', title: 'Booking expired', message: 'Payment was not received in time, so your seats were released.', link: '/dashboard/bookings' });
      n += 1;
    }
  }
  return n;
}

module.exports = { request, getOne, listMine, listForAgency, listAll, accept, reject, cancel, complete, expireUnpaid };
