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
