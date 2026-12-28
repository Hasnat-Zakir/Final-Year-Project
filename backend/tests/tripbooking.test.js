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

const auth = (t) => ({ Authorization: `Bearer ${t}` });
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const api = (m, url, t, body) => request(app)[m](`/api/v1${url}`).set(t ? auth(t) : {}).send(body);
const pt = (lat, lng) => ({ type: 'Point', coordinates: [lng, lat] });

let tok = {}, ids = {}, prop = {}, region;
const BASE = { route: 'hunza-trip', style: 'economy', travellers: 2, arrival: 'none' };
const book = (token, extra = {}, who = 'tourist') => api('post', '/trip-bookings', tok[who], { ...BASE, startDate: day(20), phone: '+92 300 1234567', clientToken: token, ...extra });

beforeAll(async () => {
  await h.startDb();
  for (const [key, role, email] of [['tourist', 'tourist', 'tourist@t.com'], ['tourist2', 'tourist', 'tourist2@t.com'], ['ownerA', 'hotel_owner', 'oa@t.com'], ['ownerB', 'hotel_owner', 'ob@t.com'],
    ['ownerC', 'hotel_owner', 'oc@t.com'], ['admin', 'admin', 'admin@t.com'], ['agency', 'agency', 'agency@t.com']]) {
    ids[key] = (await h.createUser(role, email))._id;
    tok[key] = (await h.login(request, app, email)).token;
  }
  region = await Region.create({ name: 'Hunza', slug: 'hunza', status: 'published' });
  const mk = (name, slug, lat, lng) => Destination.create({ name, slug, region: region._id, category: 'lake', location: pt(lat, lng), status: 'published' });
  const d1 = await mk('Lake One', 'lake-one', 36.0, 74.0); const d2 = await mk('Fort Two', 'fort-two', 36.5, 74.5);
  await TripRoute.create({ name: 'Hunza trip', slug: 'hunza-trip', status: 'published', days: [
    { title: 'Day one', destinations: [d1._id], km: 100 }, { title: 'Day two', destinations: [d2._id], km: 80 }, { title: 'Back', destinations: [], km: 50 }] });
  const mkProp = async (key, owner, name, lat, lng, price) => {
    prop[key] = await Property.create({ owner: ids[owner], region: region._id, name, slug: name.toLowerCase().replace(/ /g, '-'), type: 'hotel', description: 'x', priceFrom: price, location: pt(lat, lng), status: 'published', verification: 'approved' });
    prop[key + 'Room'] = await Room.create({ property: prop[key]._id, name: 'Double', type: 'double', capacity: 2, totalUnits: 1, pricePerNight: price });
  };
  await mkProp('A', 'ownerA', 'Hotel A', 36.0, 74.0, 6000);   // cheapest near night 1
  await mkProp('A2', 'ownerA', 'Hotel A2', 36.0, 74.01, 9000); // alternative for night 1
  await mkProp('B', 'ownerB', 'Hotel B', 36.5, 74.5, 7000);   // cheapest near night 2
  await mkProp('C', 'ownerC', 'Hotel C', 36.5, 74.51, 8000);  // alternative for night 2
});
afterAll(h.stopDb);

describe('quote', () => {
  test('is public, server-priced, and checks availability', async () => {
    const res = await api('post', '/trip-bookings/quote', null, { ...BASE, startDate: day(20) });
    expect(res.status).toBe(200);
    const q = res.body.data;
    expect(q.allAvailable).toBe(true);
    expect(q.segments.map((s) => s.property.name)).toEqual(['Hotel A', 'Hotel B']);
    expect(q.lines.find((l) => l.key === 'stay').amount).toBe(6000 + 7000);
    expect(q.lines.filter((l) => l.estimate).map((l) => l.key)).toEqual(expect.arrayContaining(['transport', 'food', 'activities']));
    expect(q.nights[0].options.length).toBe(2);
  });
  test('rejects past dates and unknown trips', async () => {
    expect((await api('post', '/trip-bookings/quote', null, { ...BASE, startDate: day(-1) })).status).toBe(400);
    expect((await api('post', '/trip-bookings/quote', null, { ...BASE, route: 'nope', startDate: day(5) })).status).toBe(404);
  });
});

describe('who can book', () => {
  test('logged-out, agency, hotel owner and admin cannot; tourist can', async () => {
    expect((await book('tok-logged-out', {}, 'none')).status).toBe(401);
    for (const who of ['agency', 'ownerA', 'admin']) expect((await book('tok-' + who, {}, who)).status).toBe(403);
  });
  test('past dates are blocked', async () => {
    expect((await book('tok-past', { startDate: day(-2) })).status).toBe(400);
    expect(await TripBooking.countDocuments()).toBe(0);
  });
});

describe('booking lifecycle', () => {
  let tb;
  test('tourist books: one request per hotel, ignoring any total from the browser', async () => {
    const res = await book('token-0001', { total: 1, lines: [], note: 'Window seat please' });
    expect(res.status).toBe(201);
    tb = res.body.data;
    expect(tb.reference).toMatch(/^GB-[A-Z0-9]{6}$/);
    expect(tb.status).toBe('pending');
    expect(tb.stays.map((s) => [s.propertyName, s.statusLabel])).toEqual([['Hotel A', 'Pending'], ['Hotel B', 'Pending']]);
    expect(tb.total).toBeGreaterThan(1000);
    const ownerList = (await api('get', '/owner/room-bookings', tok.ownerA)).body.data;
    expect(ownerList[0].guestNote).toContain(tb.reference);
    expect(ownerList[0].nights).toBe(1);
  });
  test('double submit returns the same booking and creates nothing extra', async () => {
    const again = await book('token-0001');
    expect(again.status).toBe(200);
    expect(again.body.data.reference).toBe(tb.reference);
    const parallel = await Promise.all([book('token-par-1'), book('token-par-1')]);
    expect(new Set(parallel.map((r) => r.body.data.reference)).size).toBe(1);
    expect(await TripBooking.countDocuments()).toBe(2);
    expect(await RoomBooking.countDocuments({ status: { $ne: 'cancelled' } })).toBe(4); // 2 bookings x 2 hotels (the parallel loser was rolled back)
  });
  test('confirmed only when every hotel accepts; a rejection needs attention and can be replaced', async () => {
    const mine = async () => (await api('get', `/trip-bookings/${tb._id}`, tok.tourist)).body.data;
    const rbs = await RoomBooking.find({ guestNote: new RegExp(tb.reference) }).sort('checkIn');
    expect(rbs).toHaveLength(2);
    expect((await api('patch', `/owner/room-bookings/${rbs[0]._id}/accept`, tok.ownerA, {})).status).toBe(200);
    expect((await mine()).status).toBe('pending');
    expect((await api('patch', `/owner/room-bookings/${rbs[1]._id}/reject`, tok.ownerB, { note: 'Full' })).status).toBe(200);
    const m = await mine();
    expect(m.status).toBe('needs_attention');
    expect(m.stays[1]).toMatchObject({ status: 'rejected', statusLabel: 'Rejected', ownerNote: 'Full' });

    // cannot replace a hotel that is still pending/accepted, or with one that is not an option
    expect((await api('patch', `/trip-bookings/${tb._id}/stays/0/replace`, tok.tourist, { property: String(prop.A2._id) })).status).toBe(409);
    expect((await api('patch', `/trip-bookings/${tb._id}/stays/1/replace`, tok.tourist, { property: String(prop.A._id) })).status).toBe(400);
    expect((await api('patch', `/trip-bookings/${tb._id}/stays/1/replace`, tok.tourist2, { property: String(prop.C._id) })).status).toBe(404);

    const rep = await api('patch', `/trip-bookings/${tb._id}/stays/1/replace`, tok.tourist, { property: String(prop.C._id) });
    expect(rep.status).toBe(200);
    expect(rep.body.data.stays[1]).toMatchObject({ propertyName: 'Hotel C', status: 'requested' });
    expect(rep.body.data.stays[1].history[0]).toMatchObject({ propertyName: 'Hotel B', status: 'rejected' });
    expect(rep.body.data.status).toBe('pending');
    const cRb = await RoomBooking.findOne({ property: prop.C._id });
    expect((await api('patch', `/owner/room-bookings/${cRb._id}/accept`, tok.ownerC, {})).status).toBe(200);
    expect((await mine()).status).toBe('confirmed');
  });
  test('privacy: another tourist cannot read it; admin sees all; owners are not admins', async () => {
    expect((await api('get', `/trip-bookings/${tb._id}`, tok.tourist2)).status).toBe(404);
    expect((await api('get', '/trip-bookings/mine', tok.tourist2)).body.data).toHaveLength(0);
    expect((await api('get', '/trip-bookings/mine', tok.tourist)).body.data.length).toBe(2);
    const all = await api('get', '/trip-bookings/manage', tok.admin);
    expect(all.status).toBe(200);
    expect(all.body.data.length).toBe(2);
    expect(all.body.data[0].user.email).toBeTruthy();
    expect((await api('get', '/trip-bookings/manage', tok.admin + 'x')).status).toBe(401);
    expect((await api('get', '/trip-bookings/manage', tok.tourist)).status).toBe(403);
    expect((await api('get', '/trip-bookings/manage', tok.ownerA)).status).toBe(403);
    expect((await api('get', '/trip-bookings/manage?status=confirmed', tok.admin)).body.data.map((t) => t.reference)).toEqual([tb.reference]);
  });
  test('cancelling gives every hotel request back', async () => {
    const res = await api('patch', `/trip-bookings/${tb._id}/cancel`, tok.tourist);
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('cancelled');
    expect(await RoomBooking.countDocuments({ guestNote: new RegExp(tb.reference), status: { $in: ['requested', 'accepted'] } })).toBe(0);
  });
});

describe('unavailable hotels', () => {
  test('a full hotel blocks the booking with a clear list, creates nothing, and another hotel can be picked', async () => {
    // someone else takes Hotel A's only room for those dates
    const other = await api('post', '/room-bookings', tok.tourist2, { room: String(prop.ARoom._id), checkIn: day(40), checkOut: day(41), guests: 2, phone: '0300 1234567' });
    expect(other.status).toBe(201);
    await api('patch', `/owner/room-bookings/${other.body.data._id}/accept`, tok.ownerA, {});
    const before = await RoomBooking.countDocuments();
    const q = (await api('post', '/trip-bookings/quote', null, { ...BASE, startDate: day(40) })).body.data;
    expect(q.allAvailable).toBe(false);
    expect(q.segments[0]).toMatchObject({ available: false });
    const res = await book('token-full', { startDate: day(40) });
    expect(res.status).toBe(409);
    expect(res.body.details[0].hotel).toBe('Hotel A');
    expect(await RoomBooking.countDocuments()).toBe(before);
    const ok = await book('token-full-2', { startDate: day(40), stays: { 1: String(prop.A2._id) } });
    expect(ok.status).toBe(201);
    expect(ok.body.data.stays[0].propertyName).toBe('Hotel A2');
  });
  test('rolls back earlier hotel requests when a later one fails', async () => {
    await Room.updateOne({ _id: prop.BRoom._id }, { active: false }); // Hotel B stops taking bookings after the quote would pass
    const before = await RoomBooking.countDocuments({ status: 'requested' });
    const res = await book('token-rollback', { startDate: day(60) });
    expect(res.status).toBe(409);
    expect(await RoomBooking.countDocuments({ status: 'requested' })).toBe(before);
  });
});
