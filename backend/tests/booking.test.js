const os = require('os');
const path = require('path');
const fs = require('fs');
process.env.PRIVATE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-private-'));
const request = require('supertest');
const sharp = require('sharp');
const h = require('./helpers');
const app = require('../src/app');
const Region = require('../src/models/Region');
const TourPackage = require('../src/models/TourPackage');
const Booking = require('../src/models/Booking');
const Trip = require('../src/models/Trip');
const bookingSvc = require('../src/services/tourBookingService');

let ag1, ag2, admin, superAdmin, t1, t2, t3, agency1, pkg, receipt;
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const api = (m, url, t, body) => { const r = request(app)[m](`/api/v1${url}`); if (t) r.set(auth(t)); return body ? r.send(body) : r; };
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const book = (t, extra = {}) => api('post', '/bookings', t, { package: pkg._id, seats: 2, travellers: [{ name: 'Ali Khan', age: 30 }, { name: 'Sara Khan', age: 28 }], phone: '03001234567', ...extra });
const pay = (t, id, ref, method = 'easypaisa', file = receipt) => {
  const r = api('post', `/bookings/${id}/payments`, t).field('method', method).field('transactionRef', ref);
  return file ? r.attach('file', file, { filename: 'r.png', contentType: 'image/png' }) : r;
};
const seatsLeft = async () => (await TourPackage.findById(pkg._id).lean()).availableSeats;

beforeAll(async () => {
  await h.startDb();
  for (const [r, e] of [['agency', 'ag1@t.com'], ['agency', 'ag2@t.com'], ['admin', 'admin@t.com'], ['super_admin', 'sa@t.com'], ['tourist', 't1@t.com'], ['tourist', 't2@t.com'], ['tourist', 't3@t.com']]) await h.createUser(r, e);
  [ag1, ag2, admin, superAdmin, t1, t2, t3] = await Promise.all(['ag1@t.com', 'ag2@t.com', 'admin@t.com', 'sa@t.com', 't1@t.com', 't2@t.com', 't3@t.com'].map(async (e) => (await h.login(request, app, e)).token));
  receipt = await sharp({ create: { width: 60, height: 60, channels: 3, background: '#0a0' } }).png().toBuffer();
  await Region.create({ name: 'Hunza', slug: 'hunza', status: 'published' });
  agency1 = (await api('post', '/agency', ag1, { name: 'Karakoram Tours', services: ['tours'], contact: { phone: '0300' } })).body.data;
  await api('post', '/agency', ag2, { name: 'Other Tours', services: ['tours'] });
  await api('patch', `/agencies/${agency1._id}/verify`, superAdmin, { verification: 'approved' }).expect(200);
  pkg = (await api('post', '/agency/me/packages', ag1, { title: 'Hunza Escape', price: 45000, departureDate: day(30), returnDate: day(35), maxCapacity: 5, included: ['Transport'], itinerary: [{ title: 'Arrival' }] })).body.data;
  await api('patch', `/agency/me/packages/${pkg._id}/publish`, ag1, { published: true }).expect(200);
});
afterAll(h.stopDb);

describe('payment method configuration', () => {
  test('only payment:settings holders can edit; validation applies when enabling', async () => {
    expect((await api('put', '/payment-methods/easypaisa', t1, { enabled: true })).status).toBe(403);
    expect((await api('put', '/payment-methods/easypaisa', ag1, { enabled: true })).status).toBe(403);
    expect((await api('put', '/payment-methods/easypaisa', admin, { enabled: true })).status).toBe(403); // admin role lacks payment:settings
    expect((await api('put', '/payment-methods/easypaisa', superAdmin, { enabled: true })).status).toBe(400); // incomplete
    expect((await api('put', '/payment-methods/easypaisa', superAdmin, { enabled: true, accountTitle: 'GB Tours', accountNumber: '12345' })).status).toBe(400);
    expect((await api('put', '/payment-methods/paypal', superAdmin, { enabled: true })).status).toBe(400);
    expect((await api('put', '/payment-methods/easypaisa', superAdmin, { enabled: true, accountTitle: 'GB Tours', accountNumber: '03001234567', instructions: 'Send exact amount' })).status).toBe(200);
    expect((await api('put', '/payment-methods/bank_transfer', superAdmin, { enabled: true, accountTitle: 'GB Tours', accountNumber: '0123456789', bankName: 'HBL', iban: 'PK00BAD' })).status).toBe(400);
  });
  test('public list shows enabled methods only', async () => {
    const res = await api('get', '/payment-methods');
    expect(res.body.data.map((m) => m.type)).toEqual(['easypaisa']);
    const all = await api('get', '/payment-methods/manage', superAdmin);
    expect(all.body.data).toHaveLength(3);
    expect((await api('get', '/payment-methods/manage', t1)).status).toBe(403);
  });
});

describe('booking request lifecycle', () => {
  let b1;
  test('validation and authorisation', async () => {
    expect((await api('post', '/bookings', null, {})).status).toBe(401);
    expect((await book(ag1)).status).toBe(403);
    expect((await book(t1, { phone: 'abc' })).status).toBe(400);
    expect((await book(t1, { seats: 3 })).status).toBe(400); // travellers mismatch
    expect((await book(t1, { seats: 9, travellers: Array(9).fill({ name: 'Ab' }) })).status).toBe(409); // more than capacity
    expect((await book(t1, { package: '64b000000000000000000000' })).status).toBe(404);
  });
  test('request does not deduct seats; duplicate active booking blocked; price from server', async () => {
    const res = await book(t1);
    expect(res.status).toBe(201);
    b1 = res.body.data;
    expect(b1.status).toBe('requested');
    expect(b1.totalAmount).toBe(90000);
    expect(await seatsLeft()).toBe(5);
    expect((await book(t1)).status).toBe(409);
    const forged = await book(t2, { seats: 1, travellers: [{ name: 'Omar' }], totalAmount: 1 });
    expect(forged.status).toBe(201);
    expect(forged.body.data.totalAmount).toBe(45000); // client-supplied total is ignored
    await api('patch', `/bookings/${forged.body.data._id}/cancel`, t2).expect(200);
  });
  test('booking visibility is isolated', async () => {
    expect((await api('get', `/bookings/${b1._id}`, t1)).status).toBe(200);
    expect((await api('get', `/bookings/${b1._id}`, t2)).status).toBe(403);
    expect((await api('get', `/bookings/${b1._id}`, ag2)).status).toBe(403);
    expect((await api('get', `/bookings/${b1._id}`, ag1)).status).toBe(200);
    expect((await api('get', `/bookings/${b1._id}`, superAdmin)).status).toBe(200);
    expect((await api('get', '/bookings/mine', t2)).body.data.map((x) => x._id)).not.toContain(b1._id);
    expect((await api('get', '/agency/me/bookings', ag1)).body.data).toHaveLength(2); // incl. the cancelled forged-total one
    expect((await api('get', '/agency/me/bookings', ag2)).body.data).toHaveLength(0);
    expect((await api('get', '/bookings/manage', t1)).status).toBe(403);
    expect((await api('get', '/bookings/manage', superAdmin)).status).toBe(200);
  });
  test('other agency and tourist cannot act on the booking', async () => {
    expect((await api('patch', `/agency/me/bookings/${b1._id}/accept`, ag2)).status).toBe(403);
    expect((await api('patch', `/agency/me/bookings/${b1._id}/accept`, t1)).status).toBe(403);
    expect((await api('patch', `/bookings/${b1._id}/cancel`, t2)).status).toBe(403);
  });
  test('payment is impossible before acceptance', async () => {
    expect((await pay(t1, b1._id, 'EP100001')).status).toBe(409);
  });
  test('accept reserves seats once; second accept conflicts', async () => {
    expect((await api('patch', `/agency/me/bookings/${b1._id}/accept`, ag1, { note: 'Welcome' })).status).toBe(200);
    expect(await seatsLeft()).toBe(3);
    expect((await api('patch', `/agency/me/bookings/${b1._id}/accept`, ag1)).status).toBe(409);
    const fresh = (await api('get', `/bookings/${b1._id}`, t1)).body.data;
    expect(fresh.status).toBe('accepted');
    expect(new Date(fresh.paymentDeadline).getTime()).toBeGreaterThan(Date.now());
  });
  test('cancel releases held seats exactly once', async () => {
    expect((await api('patch', `/bookings/${b1._id}/cancel`, t1)).status).toBe(200);
    expect(await seatsLeft()).toBe(5);
    expect((await api('patch', `/bookings/${b1._id}/cancel`, t1)).status).toBe(409);
    expect(await seatsLeft()).toBe(5);
  });
  test('reject works on requested bookings only', async () => {
    const b = (await book(t1)).body.data; // cancelled one no longer blocks a new one
    expect((await api('patch', `/agency/me/bookings/${b._id}/reject`, ag1, { note: 'Full' })).status).toBe(200);
    expect((await api('patch', `/agency/me/bookings/${b._id}/accept`, ag1)).status).toBe(409);
    expect(await seatsLeft()).toBe(5);
  });
});

describe('concurrent seat reservation', () => {
  test('two simultaneous accepts for the last seats: exactly one wins, never oversold', async () => {
    const a = (await book(t1, { seats: 3, travellers: [{ name: 'A1' }, { name: 'A2' }, { name: 'A3' }] })).body.data;
    const b = (await book(t2, { seats: 3, travellers: [{ name: 'B1' }, { name: 'B2' }, { name: 'B3' }] })).body.data;
    const res = await Promise.all([a, b].map((x) => api('patch', `/agency/me/bookings/${x._id}/accept`, ag1)));
    expect(res.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await seatsLeft()).toBe(2);
    const loser = [a, b][res.findIndex((r) => r.status === 409)];
    expect((await Booking.findById(loser._id)).status).toBe('requested');
    // clean up: cancel the winner so later tests have full capacity
    const winner = [a, b][res.findIndex((r) => r.status === 200)];
    const token = winner === a ? t1 : t2;
    await api('patch', `/bookings/${winner._id}/cancel`, token).expect(200);
    await api('patch', `/agency/me/bookings/${loser._id}/reject`, ag1).expect(200);
    expect(await seatsLeft()).toBe(5);
  });
});

describe('manual payment and verification', () => {
  let b, payment;
  beforeAll(async () => {
    b = (await book(t1)).body.data;
    await api('patch', `/agency/me/bookings/${b._id}/accept`, ag1).expect(200);
  });
  test('rejects missing receipt, bad file, disabled method, bad reference', async () => {
    expect((await pay(t1, b._id, 'EP200001', 'easypaisa', null)).status).toBe(400);
    expect((await api('post', `/bookings/${b._id}/payments`, t1).field('method', 'easypaisa').field('transactionRef', 'EP200001').attach('file', Buffer.from('MZ evil'), { filename: 'a.png', contentType: 'image/png' })).status).toBe(400);
    expect((await pay(t1, b._id, 'EP200001', 'jazzcash')).status).toBe(400); // not enabled
    expect((await pay(t1, b._id, 'bad ref!')).status).toBe(400);
    expect((await pay(t2, b._id, 'EP200001')).status).toBe(404); // someone else's booking
    expect((await Booking.findById(b._id)).paymentStatus).toBe('unpaid'); // failed attempts left no trace
  });
  test('valid submission goes to pending verification; amount is server-set; receipt key hidden', async () => {
    const res = await pay(t1, b._id, 'ep200001');
    expect(res.status).toBe(201);
    payment = res.body.data;
    expect(payment.status).toBe('pending_verification');
    expect(payment.amount).toBe(90000);
    expect(payment.transactionRef).toBe('EP200001');
    expect(JSON.stringify(res.body)).not.toMatch(/"key"|activeRef/);
    expect((await Booking.findById(b._id)).paymentStatus).toBe('pending_verification');
    expect((await pay(t1, b._id, 'EP200002')).status).toBe(409); // already pending
  });
  test('cancel is blocked while payment is pending', async () => {
    expect((await api('patch', `/bookings/${b._id}/cancel`, t1)).status).toBe(409);
    expect((await api('patch', `/bookings/${b._id}/cancel`, ag1)).status).toBe(409);
  });
  test('receipt is private to payer, owning agency and finance admins', async () => {
    const url = `/payments/${payment._id}/receipt`;
    expect((await api('get', url)).status).toBe(401);
    expect((await api('get', url, t2)).status).toBe(404);
    expect((await api('get', url, ag2)).status).toBe(404);
    expect((await api('get', url, admin)).status).toBe(404); // moderation admin has no finance permission
    for (const t of [t1, ag1, superAdmin]) {
      const r = await api('get', url, t);
      expect(r.status).toBe(200);
      expect(r.headers['cache-control']).toMatch(/no-store/);
      expect(r.headers['content-type']).toBe('image/webp');
    }
    expect((await request(app).get(`/uploads/${payment._id}`)).status).toBe(404);
  });
  test('only the owning agency or finance admin can verify; tourists cannot self-verify', async () => {
    expect((await api('patch', `/payments/${payment._id}/verify`, t1)).status).toBe(403);
    expect((await api('patch', `/payments/${payment._id}/verify`, ag2)).status).toBe(403);
    expect((await api('get', '/payments/manage', t1)).status).toBe(403);
    expect((await api('get', '/agency/me/payments', ag1)).body.data).toHaveLength(1);
    expect((await api('get', '/agency/me/payments', ag2)).body.data).toHaveLength(0);
  });
  test('rejection needs a reason, frees the reference, and allows resubmission', async () => {
    expect((await api('patch', `/payments/${payment._id}/reject`, ag1, {})).status).toBe(400);
    expect((await api('patch', `/payments/${payment._id}/reject`, ag1, { reason: 'Amount does not match' })).status).toBe(200);
    expect((await Booking.findById(b._id)).paymentStatus).toBe('rejected');
    expect((await api('patch', `/payments/${payment._id}/verify`, ag1)).status).toBe(409); // already decided
    const again = await pay(t1, b._id, 'EP200001'); // same ref can be reused after rejection by the same booking
    expect(again.status).toBe(201);
    payment = again.body.data;
  });
  test('duplicate transaction reference across bookings is refused', async () => {
    const other = (await book(t2, { seats: 1, travellers: [{ name: 'Omar' }] })).body.data;
    await api('patch', `/agency/me/bookings/${other._id}/accept`, ag1).expect(200);
    expect((await pay(t2, other._id, 'EP200001')).status).toBe(409);
    expect((await Booking.findById(other._id)).paymentStatus).toBe('unpaid');
    await api('patch', `/bookings/${other._id}/cancel`, t2).expect(200);
  });
  test('verification confirms the booking and issues a Trip ID', async () => {
    const res = await api('patch', `/payments/${payment._id}/verify`, ag1, { note: 'Seen in account' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('verified');
    const full = (await api('get', `/bookings/${b._id}`, t1)).body.data;
    expect(full.status).toBe('confirmed');
    expect(full.paymentStatus).toBe('verified');
    expect(full.tripId).toMatch(/^GB-\d{4}-[A-Z0-9]{6}$/);
    expect(full.payments[0].history.length).toBeGreaterThanOrEqual(2);
  });
  test('second confirmed tourist on the same package shares the Trip ID', async () => {
    const x = (await book(t3, { seats: 1, travellers: [{ name: 'Zain' }] })).body.data;
    await api('patch', `/agency/me/bookings/${x._id}/accept`, ag1).expect(200);
    const p = (await pay(t3, x._id, 'JC300001')).body.data;
    expect(p).toBeUndefined; // easypaisa enabled, reference unique
    const pid = (await api('get', '/payments/mine', t3)).body.data[0]._id;
    await api('patch', `/payments/${pid}/verify`, superAdmin).expect(200);
    const first = (await api('get', `/bookings/${b._id}`, t1)).body.data;
    const second = (await api('get', `/bookings/${x._id}`, t3)).body.data;
    expect(second.tripId).toBe(first.tripId);
    expect(await Trip.countDocuments({ package: pkg._id })).toBe(1);
  });
  test('refund only after cancellation and only for verified payments', async () => {
    expect((await api('patch', `/payments/${payment._id}/refund`, ag1, { note: 'x' })).status).toBe(409); // booking not cancelled
    expect((await api('patch', `/bookings/${b._id}/cancel`, t1)).status).toBe(200);
    expect((await api('patch', `/payments/${payment._id}/refund`, t1)).status).toBe(403);
    expect((await api('patch', `/payments/${payment._id}/refund`, ag1, { note: 'Returned via Easypaisa' })).status).toBe(200);
    expect((await Booking.findById(b._id)).paymentStatus).toBe('refunded');
    expect((await api('patch', `/payments/${payment._id}/refund`, ag1)).status).toBe(409);
  });
  test('admin payment report totals verified/refunded money', async () => {
    const res = await api('get', '/payments/report', superAdmin);
    expect(res.status).toBe(200);
    expect(res.body.data.byStatus.refunded.amount).toBe(90000);
    expect(res.body.data.byStatus.verified.amount).toBe(45000);
    expect((await api('get', '/payments/report', t1)).status).toBe(403);
    expect((await api('get', '/payments/manage?status=refunded', superAdmin)).body.data).toHaveLength(1);
  });
});

describe('payment window expiry', () => {
  test('expired unpaid holds release seats; paid or pending ones are untouched', async () => {
    const before = await seatsLeft();
    const [u1, u2] = await Promise.all([t1, t2].map(async (t) => {
      const x = (await book(t, { seats: 1, travellers: [{ name: 'Hold' }] })).body.data;
      await api('patch', `/agency/me/bookings/${x._id}/accept`, ag1).expect(200);
      return x;
    }));
    expect(await seatsLeft()).toBe(before - 2);
    await Booking.updateOne({ _id: u1._id }, { paymentDeadline: new Date(Date.now() - 1000) });
    expect(await bookingSvc.expireUnpaid()).toBe(1);
    expect(await bookingSvc.expireUnpaid()).toBe(0); // idempotent
    expect(await seatsLeft()).toBe(before - 1);
    expect((await Booking.findById(u1._id)).cancelledBy).toBe('system');
    expect((await Booking.findById(u2._id)).status).toBe('accepted');
    // late payment is refused
    await Booking.updateOne({ _id: u2._id }, { paymentDeadline: new Date(Date.now() - 1000) });
    expect((await pay(t2, u2._id, 'LATE0001')).status).toBe(409);
  });
});
