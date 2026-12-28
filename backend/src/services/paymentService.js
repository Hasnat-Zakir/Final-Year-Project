const { payments, bookings, seats } = require('../repositories/bookingRepositories');
const Agency = require('../models/Agency');
const methodSvc = require('./paymentMethodService');
const tripSvc = require('./tripService');
const privateStorage = require('../storage/privateStorage');
const { validateDocument } = require('../utils/documentUpload');
const ApiError = require('../utils/ApiError');
const { parsePagination, buildMeta } = require('../utils/pagination');
const { hasPermission } = require('../middlewares/auth');
const { notify, toAgencyOwner } = require('./notificationService');

const entry = (status, user, note = '') => ({ status, by: user._id, note, at: new Date() });

async function loadPayment(id) {
  const p = await payments.findById(id);
  if (!p) throw ApiError.notFound('Payment not found');
  return p;
}

// The agency that owns the booking, or a user with payment:verify:any, may review payments.
async function canReview(user, payment) {
  if (hasPermission(user, 'payment:verify:any')) return true;
  if (user.role.name !== 'agency') return false;
  const a = await Agency.findOne({ owner: user._id }).select('_id').lean();
  return !!a && String(a._id) === String(payment.agency);
}
async function assertReviewer(user, payment) {
  if (!(await canReview(user, payment))) throw ApiError.forbidden('You cannot review this payment');
}

// Tourist reports a manual transfer: reference + receipt screenshot. Amount is fixed by the server.
async function submit(user, bookingId, { method, transactionRef }, file) {
  const b = await bookings.findById(bookingId);
  if (!b || String(b.tourist) !== String(user._id)) throw ApiError.notFound('Booking not found');
  if (b.status !== 'accepted') throw ApiError.conflict('Payment is only possible after the agency accepts your booking');
  if (b.paymentDeadline && b.paymentDeadline <= new Date()) throw ApiError.conflict('The payment window for this booking has closed');
  if (!file) throw ApiError.badRequest('Upload your payment receipt');
  const m = await methodSvc.getEnabled(method);
  const { data, ext, mimeType } = await validateDocument(file.buffer);

  // Claim the booking first (atomic) so two submissions cannot both proceed.
  const before = await bookings.transition(bookingId, { status: 'accepted', paymentStatus: { $in: ['unpaid', 'rejected'] } }, { paymentStatus: 'pending_verification' });
  if (!before) throw ApiError.conflict('A payment for this booking is already pending or verified');

  const key = await privateStorage.save(data, ext);
  const ref = transactionRef.trim().toUpperCase();
  try {
    const payment = await payments.create({
      booking: b._id, tourist: user._id, agency: b.agency, method, amount: b.totalAmount, transactionRef: ref,
      accountSnapshot: { accountTitle: m.accountTitle, accountNumber: m.accountNumber, bankName: m.bankName, iban: m.iban },
      receipt: { key, mimeType, size: data.length }, activeRef: `${method}:${ref}`, history: [entry('pending_verification', user, 'Submitted by tourist')],
    });
    const o = payment.toObject(); delete o.receipt.key; delete o.activeRef;
    toAgencyOwner(b.agency, { type: 'payment_submitted', title: 'Payment awaiting verification', message: `PKR ${b.totalAmount} via ${method}, ref ${ref}`, link: '/agency/payments' });
    require('./notificationService').notifyStaff('payment:verify:any', { type: 'payment_submitted', title: 'Payment awaiting verification', message: `PKR ${b.totalAmount} via ${method}, ref ${ref}`, link: '/admin/payments' });
    return o;
  } catch (e) {
    await privateStorage.remove(key);
    await bookings.set(bookingId, { paymentStatus: before.paymentStatus });
    if (e.code === 11000) throw ApiError.conflict('This transaction reference has already been used');
    throw e;
  }
}

async function verify(user, id, note = '') {
  const p = await loadPayment(id);
  await assertReviewer(user, p);
  const updated = await payments.transition(id, 'pending_verification', { status: 'verified', verifiedBy: user._id, verifiedAt: new Date(), reviewNote: note }, entry('verified', user, note));
  if (!updated) throw ApiError.conflict(`Payment is already ${p.status}`);
  // Confirm the booking; seats are already held from acceptance.
  const before = await bookings.transition(p.booking, { status: 'accepted' }, { status: 'confirmed', paymentStatus: 'verified' });
  if (!before) {
    await payments.transition(id, 'verified', { status: 'pending_verification' }, entry('pending_verification', user, 'Reverted: booking is no longer awaiting payment'));
    throw ApiError.conflict('Booking is no longer awaiting payment');
  }
  const trip = await tripSvc.attach(before, await seats.findPackage(before.package));
  notify(p.tourist, { type: 'payment_verified', title: 'Booking confirmed', message: `Payment verified. Your Trip ID is ${trip.tripId}.`, link: '/dashboard/bookings' });
  return payments.findById(id).then((x) => scrub(x));
}

async function reject(user, id, reason) {
  const p = await loadPayment(id);
  await assertReviewer(user, p);
  const updated = await payments.transition(id, 'pending_verification', { status: 'rejected', reviewNote: reason, verifiedBy: user._id, verifiedAt: new Date() }, entry('rejected', user, reason));
  if (!updated) throw ApiError.conflict(`Payment is already ${p.status}`);
  await bookings.set(p.booking, { paymentStatus: 'rejected' });
  notify(p.tourist, { type: 'payment_rejected', title: 'Payment rejected', message: reason, link: '/dashboard/bookings' });
  return scrub(updated);
}

// Only after money has really been returned; the booking must already be cancelled.
async function refund(user, id, note = '') {
  const p = await loadPayment(id);
  await assertReviewer(user, p);
  const b = await bookings.findById(p.booking);
  if (b.status !== 'cancelled') throw ApiError.conflict('Only payments of cancelled bookings can be refunded');
  const updated = await payments.transition(id, 'verified', { status: 'refunded', reviewNote: note }, entry('refunded', user, note));
  if (!updated) throw ApiError.conflict('Only verified payments can be refunded');
  await bookings.set(p.booking, { paymentStatus: 'refunded' });
  notify(p.tourist, { type: 'payment_refunded', title: 'Payment refunded', message: note, link: '/dashboard/payments' });
  return scrub(updated);
}

const scrub = (doc) => { const o = doc.toObject ? doc.toObject() : { ...doc }; if (o.receipt) delete o.receipt.key; delete o.activeRef; return o; };

// Receipt is visible to the paying tourist, the owning agency, and finance admins only.
async function openReceipt(user, id) {
  const p = await loadPayment(id);
  const allowed = String(p.tourist) === String(user._id) || (await canReview(user, p));
  if (!allowed || !p.receipt?.key || !(await privateStorage.exists(p.receipt.key))) throw ApiError.notFound('Receipt not found');
  return { stream: await privateStorage.stream(p.receipt.key), mimeType: p.receipt.mimeType, name: `receipt-${p.transactionRef}` };
}

async function listMine(user, query) {
  const p = parsePagination(query);
  const { items, total } = await payments.list({ filter: { tourist: user._id, ...(query.status && { status: query.status }) }, ...p });
  return { items, meta: buildMeta(total, p) };
}
async function listForAgency(user, query) {
  const a = await Agency.findOne({ owner: user._id }).select('_id').lean();
  if (!a) throw ApiError.notFound('Create your agency profile first');
  const p = parsePagination(query);
  const { items, total } = await payments.list({ filter: { agency: a._id, ...(query.status && { status: query.status }) }, ...p });
  return { items, meta: buildMeta(total, p) };
}
async function listAll(query) {
  const p = parsePagination(query);
  const filter = { ...(query.status && { status: query.status }), ...(query.method && { method: query.method }) };
  const { items, total } = await payments.list({ filter, ...p });
  return { items, meta: buildMeta(total, p) };
}
async function report() {
  const rows = await payments.report();
  const byStatus = {}; const byMethod = {};
  for (const { _id: { status, method }, count, amount } of rows) {
    byStatus[status] = { count: (byStatus[status]?.count || 0) + count, amount: (byStatus[status]?.amount || 0) + amount };
    if (status === 'verified') byMethod[method] = { count: (byMethod[method]?.count || 0) + count, amount: (byMethod[method]?.amount || 0) + amount };
  }
  return { byStatus, verifiedByMethod: byMethod };
}

module.exports = { submit, verify, reject, refund, openReceipt, listMine, listForAgency, listAll, report };
