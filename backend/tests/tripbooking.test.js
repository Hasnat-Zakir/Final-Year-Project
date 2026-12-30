const request = require('supertest');
const h = require('./helpers');
const app = require('../src/app');
const Region = require('../src/models/Region');
const Destination = require('../src/models/Destination');
const TripRoute = require('../src/models/TripRoute');
const Property = require('../src/models/Property');
const Room = require('../src/models/Room');
const TripBooking = require('../src/models/TripBooking');
const RoomBooking = require('../src/models/RoomBooking');
const Notification = require('../src/models/Notification');

const auth = (t) => ({ Authorization: `Bearer ${t}` });
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const api = (m, url, t, body) => request(app)[m](`/api/v1${url}`).set(t ? auth(t) : {}).send(body);
const pt = (lat, lng) => ({ type: 'Point', coordinates: [lng, lat] });

let tok = {}, ids = {}, prop = {}, region;
const BASE = { route: 'hunza-trip', style: 'economy', travellers: 2, arrival: 'none' };
const book = (token, extra = {}, who = 'tourist') => api('post', '/trip-bookings', tok[who], { ...BASE, startDate: day(20), phone: '+92 300 1234567', clientToken: token, ...extra });

beforeAll(async () => {
  await h.startDb();
  for (const [key, role, email] of [['tourist', 'tourist', 'tourist@t.com'], ['tourist2', 'tourist', 'tourist2@t.com'], ['owner', 'hotel_owner', 'o@t.com'],
    ['admin', 'admin', 'admin@t.com'], ['superadmin', 'super_admin', 'sa@t.com'], ['agency', 'agency', 'agency@t.com']]) {
    ids[key] = (await h.createUser(role, email))._id;
    tok[key] = (await h.login(request, app, email)).token;
  }
  region = await Region.create({ name: 'Hunza', slug: 'hunza', status: 'published' });
  const mk = (name, slug, lat, lng) => Destination.create({ name, slug, region: region._id, category: 'lake', location: pt(lat, lng), status: 'published' });
  const d1 = await mk('Lake One', 'lake-one', 36.0, 74.0); const d2 = await mk('Fort Two', 'fort-two', 36.5, 74.5);
  await TripRoute.create({ name: 'Hunza trip', slug: 'hunza-trip', status: 'published', days: [
    { title: 'Day one', destinations: [d1._id], km: 100 }, { title: 'Day two', destinations: [d2._id], km: 80 }, { title: 'Back', destinations: [], km: 50 }] });
  const mkProp = async (key, name, lat, lng, price) => {
    prop[key] = await Property.create({ owner: ids.owner, region: region._id, name, slug: name.toLowerCase().replace(/ /g, '-'), type: 'hotel', description: 'x', priceFrom: price, location: pt(lat, lng), status: 'published', verification: 'approved' });
    await Room.create({ property: prop[key]._id, name: 'Double', type: 'double', capacity: 2, totalUnits: 1, pricePerNight: price });
  };
  await mkProp('A', 'Hotel A', 36.0, 74.0, 6000); await mkProp('A2', 'Hotel A2', 36.0, 74.01, 9000); await mkProp('B', 'Hotel B', 36.5, 74.5, 7000);
});
afterAll(h.stopDb);

describe('quote', () => {
  test('is public and priced by the server, with every figure marked as an estimate', async () => {
    const res = await api('post', '/trip-bookings/quote', null, { ...BASE, startDate: day(20) });
    expect(res.status).toBe(200);
    const q = res.body.data;
    expect(q.stays.map((s) => s.property.name)).toEqual(['Hotel A', 'Hotel B']);
    expect(q.lines.find((l) => l.key === 'stay').amount).toBe(6000 + 7000);
    expect(q.lines.every((l) => l.estimate)).toBe(true);
    expect(q.total).toBeGreaterThan(0);
    expect(q.nights[0].options.length).toBe(2);
  });
  test('rejects past dates and unknown trips', async () => {
    expect((await api('post', '/trip-bookings/quote', null, { ...BASE, startDate: day(-1) })).status).toBe(400);
    expect((await api('post', '/trip-bookings/quote', null, { ...BASE, route: 'nope', startDate: day(5) })).status).toBe(404);
  });
});

describe('planning needs an account', () => {
  test('the budget planner refuses anonymous callers and works for logged-in users', async () => {
    expect((await api('post', '/planner/budget', null, { days: 3, travellers: 2 })).status).toBe(401);
    expect((await api('post', '/planner/budget', tok.tourist, { days: 3, travellers: 2 })).status).toBe(200);
  });
});

describe('who can book', () => {
  test('logged-out, agency, hotel owner and admin cannot; tourist can', async () => {
    expect((await book('tok-logged-out', {}, 'none')).status).toBe(401);
    for (const who of ['agency', 'owner', 'admin']) expect((await book('tok-' + who, {}, who)).status).toBe(403);
  });
  test('past dates are blocked', async () => {
    expect((await book('tok-past', { startDate: day(-2) })).status).toBe(400);
    expect(await TripBooking.countDocuments()).toBe(0);
  });
});

describe('admin confirmation is the only step', () => {
  let tb;
  test('a booking starts pending, ignores browser totals, sends no hotel requests and tells the admins', async () => {
    const res = await book('token-0001', { total: 1, lines: [], status: 'confirmed', note: 'Window seat please' });
    expect(res.status).toBe(201);
    tb = res.body.data;
    expect(tb.reference).toMatch(/^GB-[A-Z0-9]{6}$/);
    expect(tb.status).toBe('pending');
    expect(tb.total).toBeGreaterThan(1000);
    expect(tb.stays.map((s) => s.propertyName)).toEqual(['Hotel A', 'Hotel B']);
    expect(await RoomBooking.countDocuments()).toBe(0); // hotels are not asked to confirm anything
    expect(await Notification.countDocuments({ type: 'trip_booking', user: ids.admin })).toBe(1);
    expect(await Notification.countDocuments({ type: 'trip_booking', user: ids.superadmin })).toBe(1);
    expect(await Notification.countDocuments({ type: 'trip_booking', user: ids.tourist })).toBe(0);
  });
  test('double submit returns the same booking and creates nothing extra', async () => {
    const again = await book('token-0001');
    expect(again.status).toBe(200);
    expect(again.body.data.reference).toBe(tb.reference);
    const parallel = await Promise.all([book('token-par-1'), book('token-par-1')]);
    expect(new Set(parallel.map((r) => r.body.data.reference)).size).toBe(1);
    expect(await TripBooking.countDocuments()).toBe(2);
  });
  test('only admins can decide: tourists, owners and agencies cannot, the owner of the trip cannot confirm it', async () => {
    for (const who of ['tourist', 'owner', 'agency', 'tourist2']) expect((await api('patch', `/trip-bookings/${tb._id}/confirm`, tok[who], {})).status).toBe(403);
    expect((await api('patch', `/trip-bookings/${tb._id}/confirm`, null, {})).status).toBe(401);
    expect((await api('get', `/trip-bookings/${tb._id}`, tok.tourist)).body.data.status).toBe('pending');
  });
  test('admin confirms: the tourist is told the trip is booked; it cannot be decided twice', async () => {
    const res = await api('patch', `/trip-bookings/${tb._id}/confirm`, tok.admin, { note: 'See you in Hunza' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'confirmed', adminNote: 'See you in Hunza' });
    const mine = (await api('get', `/trip-bookings/${tb._id}`, tok.tourist)).body.data;
    expect(mine.status).toBe('confirmed');
    expect(mine.statusLabel).toMatch(/booked/i);
    const n = await Notification.findOne({ user: ids.tourist, type: 'trip_confirmed' });
    expect(n.title).toMatch(/Congratulations/);
    expect((await api('patch', `/trip-bookings/${tb._id}/reject`, tok.admin, {})).status).toBe(409);
    expect((await api('patch', `/trip-bookings/${tb._id}/confirm`, tok.superadmin, {})).status).toBe(409);
  });
  test('admin rejects another booking with a reason', async () => {
    const other = (await book('token-0002')).body.data;
    const res = await api('patch', `/trip-bookings/${other._id}/reject`, tok.superadmin, { note: 'Dates not possible' });
    expect(res.body.data).toMatchObject({ status: 'rejected', adminNote: 'Dates not possible' });
    expect((await Notification.findOne({ user: ids.tourist, type: 'trip_rejected' })).message).toBe('Dates not possible');
    expect((await api('patch', `/trip-bookings/${other._id}/cancel`, tok.tourist)).status).toBe(409); // already decided as rejected
  });
  test('privacy and the admin list', async () => {
    expect((await api('get', `/trip-bookings/${tb._id}`, tok.tourist2)).status).toBe(404);
    expect((await api('get', '/trip-bookings/mine', tok.tourist2)).body.data).toHaveLength(0);
    const all = await api('get', '/trip-bookings/manage', tok.admin);
    expect(all.status).toBe(200);
    expect(all.body.data.length).toBe(3);
    expect(all.body.data[0].user.email).toBeTruthy();
    for (const who of ['tourist', 'owner']) expect((await api('get', '/trip-bookings/manage', tok[who])).status).toBe(403);
    expect((await api('get', '/trip-bookings/manage?status=confirmed', tok.admin)).body.data.map((t) => t.reference)).toEqual([tb.reference]);
    expect((await api('get', '/trip-bookings/manage?q=tourist@t.com', tok.admin)).body.data.length).toBe(3);
    expect((await api('get', '/trip-bookings/manage?q=nobody', tok.admin)).body.data.length).toBe(0);
  });
  test('the tourist can cancel a confirmed booking', async () => {
    const res = await api('patch', `/trip-bookings/${tb._id}/cancel`, tok.tourist);
    expect(res.body.data.status).toBe('cancelled');
    expect((await api('patch', `/trip-bookings/${tb._id}/cancel`, tok.tourist)).status).toBe(409);
    expect((await api('patch', `/trip-bookings/${tb._id}/cancel`, tok.tourist2)).status).toBe(404);
  });
});

describe('screenshot is accepted even before payment accounts exist', () => {
  test('optional, stored privately', async () => {
    const sharp = require('sharp');
    const png = await sharp({ create: { width: 30, height: 30, channels: 3, background: '#a52' } }).png().toBuffer();
    const r = request(app).post('/api/v1/trip-bookings').set(auth(tok.tourist2));
    for (const [k, v] of Object.entries({ ...BASE, startDate: day(27), phone: '+92 300 1234567', clientToken: 'tok-noacct-01' })) r.field(k, String(v));
    r.attach('file', png, { filename: 'p.png', contentType: 'image/png' });
    const res = await r;
    expect(res.status).toBe(201);
    expect(res.body.data.payment.hasReceipt).toBe(true);
    expect(res.body.data.payment.amount).toBe(Math.round(res.body.data.total * 0.2));
    expect((await api('post', '/trip-bookings', tok.tourist2, { ...BASE, startDate: day(28), phone: '+92 300 1234567', clientToken: 'tok-noacct-02' })).status).toBe(201);
  });
});

describe('payment proof before confirming', () => {
  const sharp = require('sharp');
  let png;
  const form = (token, extra = {}, file = true) => {
    const r = request(app).post('/api/v1/trip-bookings').set(auth(tok.tourist2));
    const f = { ...BASE, startDate: day(25), phone: '+92 300 1234567', clientToken: token, method: 'easypaisa', transactionRef: 'TX-1001', ...extra };
    for (const [k, v] of Object.entries(f)) if (v !== undefined) r.field(k, String(v));
    if (file) r.attach('file', png, { filename: 'proof.png', contentType: 'image/png' });
    return r;
  };
  beforeAll(async () => {
    png = await sharp({ create: { width: 40, height: 40, channels: 3, background: '#2a7' } }).png().toBuffer();
    const r = await api('put', '/payment-methods/easypaisa', tok.superadmin, { enabled: true, accountTitle: 'GB Tours', accountNumber: '03001234567' });
    expect(r.status).toBe(200);
  });

  test('the booking page can list the accounts to pay', async () => {
    const res = await api('get', '/payment-methods');
    expect(res.body.data.map((m) => m.type)).toContain('easypaisa');
  });
  test('without the account, transaction ID or screenshot the request is refused', async () => {
    expect((await form('tok-pay-0001', {}, false)).status).toBe(400);
    expect((await form('tok-pay-0002', { transactionRef: undefined })).status).toBe(400);
    expect((await form('tok-pay-0003', { method: undefined })).status).toBe(400);
    expect((await api('post', '/trip-bookings', tok.tourist2, { ...BASE, startDate: day(25), phone: '+92 300 1234567', clientToken: 'tok-pay-0004' })).status).toBe(400);
    expect((await form('tok-pay-0005', {}, true).field('method', 'jazzcash')).status).toBe(400); // that method is not enabled
  });
  test('with proof it is saved; the screenshot is private to the tourist and staff', async () => {
    const res = await form('tok-pay-0006');
    expect(res.status).toBe(201);
    const t = res.body.data;
    expect(t.payment.method).toBe('easypaisa');
    expect(t.payment.amount).toBe(Math.round(t.total * 0.2));
    const qq = (await api('post', '/trip-bookings/quote', null, { ...BASE, startDate: day(25) })).body.data;
    expect(qq.advancePercent).toBe(20);
    expect(qq.advance).toBe(Math.round(qq.total * 0.2));
    expect(t.payment.transactionRef).toBe('TX-1001');
    expect(t.payment.hasReceipt).toBe(true);
    expect(t.payment.receipt).toBeUndefined();
    expect(JSON.stringify(t)).not.toMatch(/webp|receipt"/);
    expect(t.payment.accountSnapshot.accountNumber).toBe('03001234567');
    expect((await api('get', `/trip-bookings/${t._id}/receipt`, tok.tourist2)).status).toBe(200);
    expect((await api('get', `/trip-bookings/${t._id}/receipt`, tok.admin)).status).toBe(200);
    expect((await api('get', `/trip-bookings/${t._id}/receipt`, tok.tourist)).status).toBe(404);
    expect((await api('get', `/trip-bookings/${t._id}/receipt`, tok.owner)).status).toBe(404);
    expect((await api('get', `/trip-bookings/${t._id}/receipt`)).status).toBe(401);
    const list = (await api('get', '/trip-bookings/manage?q=TX', tok.admin)).body.data;
    expect(list.length === 0 || list[0].payment?.hasReceipt !== undefined).toBe(true);
    // a double submit with the same token returns the same booking and does not need a second upload
    const again = await form('tok-pay-0006');
    expect(again.status).toBe(200);
    expect(again.body.data._id).toBe(t._id);
  });
  test('the same transaction ID cannot be used twice, and a fake file is refused', async () => {
    expect((await form('tok-pay-0007')).status).toBe(409);
    const bad = request(app).post('/api/v1/trip-bookings').set(auth(tok.tourist2));
    for (const [k, v] of Object.entries({ ...BASE, startDate: day(25), phone: '+92 300 1234567', clientToken: 'tok-pay-0008', method: 'easypaisa', transactionRef: 'TX-2002' })) bad.field(k, String(v));
    bad.attach('file', Buffer.from('not an image'), { filename: 'x.png', contentType: 'image/png' });
    expect((await bad).status).toBe(400);
  });
});
