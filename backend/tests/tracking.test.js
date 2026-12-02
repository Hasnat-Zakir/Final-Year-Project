const http = require('http');
const request = require('supertest');
const { io: connect } = require('socket.io-client');
const h = require('./helpers');
const app = require('../src/app');
const { init } = require('../src/sockets');
const Agency = require('../src/models/Agency');
const Guide = require('../src/models/Guide');
const Vehicle = require('../src/models/Vehicle');
const Booking = require('../src/models/Booking');
const Region = require('../src/models/Region');
const LiveLocation = require('../src/models/LiveLocation');
const tripSvc = require('../src/services/tripService');
const { VEHICLE_TYPES } = require('../src/constants/agency');

const auth = (t) => ({ Authorization: `Bearer ${t}` });
const api = (m, url, t, body) => { const r = request(app)[m](`/api/v1${url}`); if (t) r.set(auth(t)); return body ? r.send(body) : r; };
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

process.env.LOCATION_MIN_INTERVAL_MS = '0'; // throttling is tested explicitly below
let server, port, tok, trip, code, guide, vehicle, otherGuide;
const sockets = [];
const open = (token) => new Promise((resolve, reject) => {
  const s = connect(`http://localhost:${port}`, { auth: { token }, transports: ['websocket'], reconnection: false, forceNew: true });
  sockets.push(s);
  s.on('connect', () => resolve(s)); s.on('connect_error', reject);
});
const ask = (s, ev, data) => new Promise((resolve) => s.emit(ev, data, resolve));
const next = (s, ev, ms = 1500) => new Promise((resolve, reject) => { const t = setTimeout(() => reject(new Error(`no ${ev}`)), ms); s.once(ev, (d) => { clearTimeout(t); resolve(d); }); });
const silent = (s, ev, ms = 400) => new Promise((resolve, reject) => { const t = setTimeout(resolve, ms); s.once(ev, () => { clearTimeout(t); reject(new Error(`unexpected ${ev}`)); }); });
const pos = { lat: 36.32, lng: 74.67, accuracy: 10 };

beforeAll(async () => {
  await h.startDb();
  server = http.createServer(app); init(server);
  await new Promise((r) => server.listen(0, r)); port = server.address().port;
  const emails = { ag1: 'ag1@t.com', ag2: 'ag2@t.com', t1: 't1@t.com', t2: 't2@t.com', t3: 't3@t.com', sa: 'sa@t.com', admin: 'admin@t.com' };
  const roles = { ag1: 'agency', ag2: 'agency', t1: 'tourist', t2: 'tourist', t3: 'tourist', sa: 'super_admin', admin: 'admin' };
  tok = {};
  for (const k of Object.keys(emails)) { await h.createUser(roles[k], emails[k]); tok[k] = (await h.login(request, app, emails[k])).token; }
  const agency1 = (await api('post', '/agency', tok.ag1, { name: 'Karakoram Tours', services: ['tours'], contact: { phone: '0300' } })).body.data;
  const agency2 = (await api('post', '/agency', tok.ag2, { name: 'Other Tours', services: ['tours'] })).body.data;
  await Agency.updateMany({}, { verification: 'approved' });
  await Region.create({ name: 'Hunza', slug: 'hunza', status: 'published' });
  const pkg = (await api('post', '/agency/me/packages', tok.ag1, { title: 'Hunza Escape', price: 45000, departureDate: day(1), returnDate: day(5), maxCapacity: 10, included: ['Transport'], itinerary: [{ title: 'Arrival' }] })).body.data;
  trip = await tripSvc.ensureForPackage({ _id: pkg._id, agency: agency1._id }); code = trip.tripId;
  guide = await Guide.create({ agency: agency1._id, name: 'Karim', phone: '0301' });
  otherGuide = await Guide.create({ agency: agency2._id, name: 'Foreign Guide' });
  vehicle = await Vehicle.create({ agency: agency1._id, type: VEHICLE_TYPES[0], plate: 'GB-123', capacity: 12 });
  const users = {};
  for (const k of ['t1', 't2']) users[k] = (await h.login(request, app, emails[k])).user;
  const me = async (k) => (await api('get', '/auth/me', tok[k])).body.data;
  for (const k of ['t1', 't2']) {
    const u = await me(k);
    await Booking.create({ package: pkg._id, agency: agency1._id, tourist: u._id, seats: 1, travellers: [{ name: 'T' }], phone: '0300', pricePerPerson: 1, totalAmount: 1, status: 'confirmed', paymentStatus: 'verified', trip: trip._id, tripId: code });
  }
});
afterAll(async () => { sockets.forEach((s) => s.close()); await new Promise((r) => server.close(r)); await h.stopDb(); });

describe('trip management (agency)', () => {
  test('only the owning agency manages the trip; assignments are validated', async () => {
    expect((await api('patch', `/agency/me/trips/${code}/assignments`, tok.t1, { guides: [] })).status).toBe(403);
    expect((await api('patch', `/agency/me/trips/${code}/assignments`, tok.ag2, { guides: [] })).status).toBe(404);
    expect((await api('patch', `/agency/me/trips/${code}/assignments`, tok.ag1, { guides: [String(otherGuide._id)] })).status).toBe(400);
    expect((await api('post', `/agency/me/trips/${code}/start`, tok.ag1)).status).toBe(400); // no guide yet
    const ok = await api('patch', `/agency/me/trips/${code}/assignments`, tok.ag1, { guides: [String(guide._id)], vehicles: [String(vehicle._id)] });
    expect(ok.status).toBe(200);
    expect(ok.body.data.guides[0].name).toBe('Karim');
    const list = (await api('get', '/agency/me/trips', tok.ag1)).body.data;
    expect(list[0]).toMatchObject({ tripId: code, status: 'scheduled', travellers: 2 });
    expect((await api('get', '/agency/me/trips', tok.ag2)).body.data).toHaveLength(0);
  });
});

describe('consent', () => {
  test('only travellers on the trip can give or read consent; default is off', async () => {
    expect((await api('get', `/trips/${code}/consent`, tok.t1)).body.data.granted).toBe(false);
    expect((await api('get', `/trips/${code}/consent`, tok.t3)).status).toBe(404);
    expect((await api('put', `/trips/${code}/consent`, tok.t3, { granted: true })).status).toBe(404);
    expect((await api('put', `/trips/${code}/consent`, tok.ag1, { granted: true })).status).toBe(403);
    expect((await api('put', `/trips/${code}/consent`, tok.t1, { granted: 'yes please' })).status).toBe(400);
    expect((await api('get', '/trips/mine', tok.t1)).body.data[0]).toMatchObject({ tripId: code, sharing: false });
    expect((await api('get', '/trips/mine', tok.t3)).body.data).toHaveLength(0);
  });
});

describe('live tracking over sockets', () => {
  let agencySock, t1Sock, t2Sock;

  test('connections need a valid token', async () => {
    await expect(open('garbage')).rejects.toThrow(/Authentication/);
    await expect(open('')).rejects.toThrow();
  });

  test('rooms are protected: strangers and other agencies cannot join', async () => {
    const stranger = await open(tok.t3);
    expect((await ask(stranger, 'trip:join', code)).ok).toBe(false);
    const other = await open(tok.ag2);
    expect((await ask(other, 'trip:join', code)).ok).toBe(false);
    expect((await ask(stranger, 'trip:join', 'x')).ok).toBe(false);
    expect((await api('get', `/trips/${code}/live`, tok.t3)).status).toBe(404);
  });

  test('nobody can share before the trip starts', async () => {
    agencySock = await open(tok.ag1);
    expect((await ask(agencySock, 'trip:join', code)).ok).toBe(true);
    const r = await ask(agencySock, 'location:update', { tripId: code, ...pos });
    expect(r.ok).toBe(false); expect(r.error).toMatch(/not active/);
  });

  test('starting the trip works once', async () => {
    t1Sock = await open(tok.t1); t2Sock = await open(tok.t2);
    expect((await ask(t1Sock, 'trip:join', code)).ok).toBe(true);
    expect((await ask(t2Sock, 'trip:join', code)).ok).toBe(true);
    const started = next(t1Sock, 'trip:status');
    expect((await api('post', `/agency/me/trips/${code}/start`, tok.ag1)).status).toBe(200);
    expect((await started).status).toBe('active');
    expect((await api('post', `/agency/me/trips/${code}/start`, tok.ag1)).status).toBe(409);
  });

  test('a tourist without consent cannot share', async () => {
    const r = await ask(t1Sock, 'location:update', { tripId: code, ...pos });
    expect(r.ok).toBe(false); expect(r.error).toMatch(/consent/i);
    expect(await LiveLocation.countDocuments()).toBe(0);
  });

  test('with consent a tourist reaches the agency only, never other tourists', async () => {
    await api('put', `/trips/${code}/consent`, tok.t1, { granted: true }).expect(200);
    const toAgency = next(agencySock, 'location:update');
    const toOtherTourist = silent(t2Sock, 'location:update');
    expect(await ask(t1Sock, 'location:update', { tripId: code, ...pos })).toEqual({ ok: true });
    expect(await toAgency).toMatchObject({ kind: 'tourist', lat: 36.32, lng: 74.67 });
    await toOtherTourist;
    expect((await api('get', `/trips/${code}/live`, tok.t2)).body.data.locations).toHaveLength(0);
    expect((await api('get', `/trips/${code}/live`, tok.ag1)).body.data.locations).toHaveLength(1);
  });

  test('invalid coordinates and flooding are rejected', async () => {
    const bad = await ask(t1Sock, 'location:update', { tripId: code, lat: 10, lng: 10 });
    expect(bad.ok).toBe(false);
    process.env.LOCATION_MIN_INTERVAL_MS = '2000';
    const s = await open(tok.t1);
    const first = await ask(s, 'location:update', { tripId: code, ...pos });
    const second = await ask(s, 'location:update', { tripId: code, ...pos });
    expect(first.ok).toBe(true); expect(second.ok).toBe(false); expect(second.error).toMatch(/fast/);
    process.env.LOCATION_MIN_INTERVAL_MS = '0';
  });

  test('the agency leader position is visible to travellers (with consent or not)', async () => {
    const seen = next(t2Sock, 'location:update');
    expect((await ask(agencySock, 'location:update', { tripId: code, lat: 35.9, lng: 74.3 })).ok).toBe(true);
    expect(await seen).toMatchObject({ kind: 'leader', lat: 35.9 });
    const snap = (await api('get', `/trips/${code}/live`, tok.t2)).body.data;
    expect(snap.locations.map((l) => l.kind)).toEqual(['leader']);
  });

  test('read-only admins can watch but not share', async () => {
    expect((await api('get', `/trips/${code}/live`, tok.admin)).status).toBe(404); // moderation admin has no tracking permission
    const sa = await open(tok.sa);
    const joined = await ask(sa, 'trip:join', code);
    expect(joined.ok).toBe(true); expect(joined.locations).toHaveLength(2);
    expect((await ask(sa, 'location:update', { tripId: code, ...pos })).ok).toBe(false);
  });

  test('revoking consent stops sharing and erases the stored position', async () => {
    const removed = next(agencySock, 'location:removed');
    await api('put', `/trips/${code}/consent`, tok.t1, { granted: false }).expect(200);
    expect((await removed).userId).toBeTruthy();
    expect(await LiveLocation.countDocuments({ kind: 'tourist' })).toBe(0);
    const s = await open(tok.t1); await ask(s, 'trip:join', code);
    expect((await ask(s, 'location:update', { tripId: code, ...pos })).ok).toBe(false);
  });

  test('a cancelled booking loses access immediately', async () => {
    const u = (await api('get', '/auth/me', tok.t2)).body.data;
    await Booking.updateOne({ tourist: u._id }, { status: 'cancelled' });
    expect((await api('get', `/trips/${code}/live`, tok.t2)).status).toBe(404);
    await Booking.updateOne({ tourist: u._id }, { status: 'confirmed' });
  });

  test('ending the trip wipes locations and blocks further updates', async () => {
    const ended = next(t2Sock, 'trip:status');
    expect((await api('post', `/agency/me/trips/${code}/end`, tok.ag1)).status).toBe(200);
    expect((await ended).status).toBe('completed');
    expect(await LiveLocation.countDocuments()).toBe(0);
    const r = await ask(agencySock, 'location:update', { tripId: code, lat: 35.9, lng: 74.3 });
    expect(r.ok).toBe(false);
    expect((await api('post', `/agency/me/trips/${code}/end`, tok.ag1)).status).toBe(409);
  });
});
