const http = require('http');
const request = require('supertest');
const { io: connect } = require('socket.io-client');
const h = require('./helpers');
const app = require('../src/app');
const { init } = require('../src/sockets');
const Agency = require('../src/models/Agency');
const Region = require('../src/models/Region');
const Destination = require('../src/models/Destination');
const Property = require('../src/models/Property');
const Booking = require('../src/models/Booking');
const RoomBooking = require('../src/models/RoomBooking');
const Room = require('../src/models/Room');
const Guide = require('../src/models/Guide');
const Notification = require('../src/models/Notification');
const tripSvc = require('../src/services/tripService');

process.env.LOCATION_MIN_INTERVAL_MS = '0';
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const api = (m, url, t, body) => { const r = request(app)[m](`/api/v1${url}`); if (t) r.set(auth(t)); return body ? r.send(body) : r; };
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const pt = (lat, lng) => ({ type: 'Point', coordinates: [lng, lat] });
const settle = () => new Promise((r) => setTimeout(r, 150)); // notifications are fire-and-forget

let server, port, tok = {}, ids = {}, region, dest, prop, agency1, trip, code;

beforeAll(async () => {
  await h.startDb();
  server = http.createServer(app); init(server);
  await new Promise((r) => server.listen(0, r)); port = server.address().port;
  const accounts = { ag1: ['agency', 'ag1@t.com'], t1: ['tourist', 't1@t.com'], t2: ['tourist', 't2@t.com'], t3: ['tourist', 't3@t.com'], ho: ['hotel_owner', 'ho@t.com'], admin: ['admin', 'admin@t.com'], sa: ['super_admin', 'sa@t.com'] };
  for (const [k, [role, email]] of Object.entries(accounts)) {
    await h.createUser(role, email);
    tok[k] = (await h.login(request, app, email)).token;
    ids[k] = (await api('get', '/auth/me', tok[k])).body.data._id;
  }
  region = await Region.create({ name: 'Hunza', slug: 'hunza', status: 'published' });
  dest = await Destination.create({ name: 'Attabad Lake', slug: 'attabad-lake', region: region._id, category: 'lake', location: pt(36.32, 74.86), status: 'published' });
  await Destination.create({ name: 'Draft Place', slug: 'draft-place', region: region._id, category: 'lake', location: pt(36.3, 74.8), status: 'draft' });
  agency1 = (await api('post', '/agency', tok.ag1, { name: 'Karakoram Tours', services: ['tours'], contact: { phone: '0300' } })).body.data;
  await Agency.updateMany({}, { verification: 'approved' });
  prop = await Property.create({ owner: ids.ho, region: region._id, name: 'Approved Inn', slug: 'approved-inn', type: 'hotel', description: 'x', priceFrom: 8000, location: pt(36.31, 74.65), status: 'published', verification: 'approved' });
  await Property.create({ owner: ids.ho, region: region._id, name: 'Costly Inn', slug: 'costly-inn', type: 'hotel', description: 'x', priceFrom: 12000, location: pt(36.31, 74.66), status: 'published', verification: 'approved' });
});
afterAll(async () => { await new Promise((r) => server.close(r)); await h.stopDb(); });
afterEach(() => vi.restoreAllMocks());

describe('blog, FAQ, testimonials, emergency contacts (CMS engine)', () => {
  test.each([
    ['blog', { title: 'Best time for Hunza', body: '<p>Autumn.</p>', tags: ['Hunza', 'Season'] }, { status: 'published' }],
    ['faqs', { question: 'Is a permit needed?', answer: 'Check with your agency.', group: 'Travel' }, {}],
    ['testimonials', { name: 'Sara K', quote: 'Wonderful trip', rating: 5 }, {}],
    ['emergency-contacts', { name: 'Local Rescue', phone: '+92 5811 000000' }, {}],
  ])('%s: staff-only writes, drafts hidden until published', async (path, body) => {
    expect((await api('post', `/${path}`, tok.t1, body)).status).toBe(403);
    expect((await api('post', `/${path}`, null, body)).status).toBe(401);
    const created = await api('post', `/${path}`, tok.admin, body);
    expect(created.status).toBe(201);
    const item = created.body.data;
    expect((await api('get', `/${path}`)).body.data).toHaveLength(0); // draft hidden
    expect((await api('get', `/${path}/${item.slug}`)).status).toBe(404);
    expect((await api('patch', `/${path}/${item._id}/publish`, tok.admin, { published: true })).status).toBe(200);
    expect((await api('get', `/${path}`)).body.data).toHaveLength(1);
    expect((await api('get', `/${path}/${item.slug}`)).status).toBe(200);
  });
  test('validation: bad phone, rating out of range, unknown tag shape', async () => {
    expect((await api('post', '/emergency-contacts', tok.admin, { name: 'X', phone: 'call me' })).status).toBe(400);
    expect((await api('post', '/testimonials', tok.admin, { name: 'X', quote: 'y', rating: 9 })).status).toBe(400);
    expect((await api('post', '/faqs', tok.admin, { question: 'Only a question' })).status).toBe(400);
  });
  test('blog tag filter and script stripping', async () => {
    const r = await api('post', '/blog', tok.admin, { title: 'XSS try', body: '<p>ok</p><script>alert(1)</script>', tags: ['safety'], status: 'published' });
    expect(r.body.data.body).not.toContain('<script');
    expect((await api('get', '/blog?tag=safety')).body.data.map((p) => p.title)).toEqual(['XSS try']);
  });
});

describe('weather (Open-Meteo proxy)', () => {
  const body = { elevation: 2400, timezone: 'Asia/Karachi', current: { temperature_2m: 12.5, weather_code: 3, wind_speed_10m: 8, relative_humidity_2m: 50 },
    daily: { time: ['2026-12-02', '2026-12-03'], weather_code: [0, 71], temperature_2m_max: [10, 4], temperature_2m_min: [-2, -6], precipitation_sum: [0, 3.2] } };
  test('returns decoded current + daily forecast and caches', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => body });
    const res = await api('get', '/weather?lat=36.32&lng=74.86');
    expect(res.status).toBe(200);
    expect(res.body.data.current).toMatchObject({ temperatureC: 12.5, text: 'Overcast' });
    expect(res.body.data.daily[1]).toMatchObject({ text: 'Snow', minC: -6, precipitationMm: 3.2 });
    await api('get', '/weather?lat=36.32&lng=74.86');
    expect(spy).toHaveBeenCalledTimes(1);
  });
  test('destination lookup, bounds validation and upstream failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => body });
    expect((await api('get', '/weather/destination/attabad-lake')).body.data.place).toBe('Attabad Lake');
    expect((await api('get', '/weather/destination/draft-place')).status).toBe(404);
    expect((await api('get', '/weather?lat=10&lng=10')).status).toBe(400);
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('down'));
    expect((await api('get', '/weather?lat=35.5&lng=75.5')).status).toBe(502);
  });
});

describe('reviews', () => {
  let review;
  test('only guests who completed a stay can review a property', async () => {
    const target = String(prop._id);
    expect((await api('post', '/reviews', tok.t1, { targetType: 'property', target, rating: 5 })).status).toBe(403);
    const elig = await api('get', `/reviews/eligibility?targetType=property&target=${target}`, tok.t1);
    expect(elig.body.data.canReview).toBe(false);
    const room = await Room.create({ property: prop._id, name: 'Double', type: 'double', capacity: 2, totalUnits: 3, pricePerNight: 8000 });
    await RoomBooking.create({ room: room._id, property: prop._id, guest: ids.t1, checkIn: new Date(Date.now() - 5 * 86400000), checkOut: new Date(Date.now() - 3 * 86400000), nights: 2, units: 1, guests: 2, pricePerNight: 8000, totalPrice: 16000, status: 'accepted' });
    expect((await api('get', `/reviews/eligibility?targetType=property&target=${target}`, tok.t1)).body.data.canReview).toBe(true);
    expect((await api('post', '/reviews', ag1Token(), { targetType: 'property', target, rating: 5 })).status).toBe(403);
  });
  const ag1Token = () => tok.ag1;
  test('create validates rating, publishes, updates the rating summary; one review per user', async () => {
    const target = String(prop._id);
    expect((await api('post', '/reviews', tok.t1, { targetType: 'property', target, rating: 6 })).status).toBe(400);
    const res = await api('post', '/reviews', tok.t1, { targetType: 'property', target, rating: 4, comment: 'Clean rooms, great view' });
    expect(res.status).toBe(201); review = res.body.data;
    expect((await api('post', '/reviews', tok.t1, { targetType: 'property', target, rating: 5 })).status).toBe(409);
    expect((await Property.findById(prop._id)).rating).toMatchObject({ avg: 4, count: 1 });
    const list = await api('get', `/reviews?targetType=property&target=${target}`);
    expect(list.body.data[0]).toMatchObject({ rating: 4 });
    expect(list.body.data[0].author).toMatch(/^\S+( \S\.)?$/); // first name + initial only
    expect(JSON.stringify(list.body)).not.toContain('t1@t.com');
    expect(list.body.meta.summary).toMatchObject({ avg: 4, count: 1 });
  });
  test('author can edit/delete only their own; moderators can hide and rating recalculates', async () => {
    const target = String(prop._id);
    expect((await api('patch', `/reviews/${review._id}`, tok.t2, { rating: 1 })).status).toBe(404);
    expect((await api('patch', `/reviews/${review._id}`, tok.t1, { rating: 5 })).status).toBe(200);
    expect((await Property.findById(prop._id)).rating.avg).toBe(5);
    expect((await api('patch', `/reviews/${review._id}/moderate`, tok.t1, { status: 'hidden' })).status).toBe(403);
    expect((await api('patch', `/reviews/${review._id}/moderate`, tok.admin, { status: 'hidden', reason: 'Spam' })).status).toBe(200);
    expect((await api('get', `/reviews?targetType=property&target=${target}`)).body.data).toHaveLength(0);
    expect((await Property.findById(prop._id)).rating.count).toBe(0);
    expect((await api('get', '/reviews/manage?status=hidden', tok.admin)).body.data).toHaveLength(1);
    expect((await api('get', '/reviews/manage', tok.t1)).status).toBe(403);
    expect((await api('delete', `/reviews/${review._id}`, tok.t1)).status).toBe(204);
  });
  test('agency reviews require a completed tour', async () => {
    const target = agency1._id;
    expect((await api('post', '/reviews', tok.t2, { targetType: 'agency', target, rating: 5 })).status).toBe(403);
    const pkg = (await api('post', '/agency/me/packages', tok.ag1, { title: 'Hunza Escape', price: 1000, departureDate: day(30), returnDate: day(35), maxCapacity: 5, included: ['x'], itinerary: [{ title: 'A' }] })).body.data;
    await Booking.create({ package: pkg._id, agency: target, tourist: ids.t2, seats: 1, travellers: [{ name: 'T' }], phone: '0300', pricePerPerson: 1, totalAmount: 1, status: 'completed', paymentStatus: 'verified' });
    expect((await api('post', '/reviews', tok.t2, { targetType: 'agency', target, rating: 5, comment: 'Great' })).status).toBe(201);
    expect((await Agency.findById(target)).rating).toMatchObject({ avg: 5, count: 1 });
  });
});

describe('notifications', () => {
  test('are created for booking events, private to the user, with unread counts', async () => {
    const pkg = (await api('post', '/agency/me/packages', tok.ag1, { title: 'Skardu Trek', price: 2000, departureDate: day(40), returnDate: day(44), maxCapacity: 5, included: ['x'], itinerary: [{ title: 'A' }] })).body.data;
    await api('patch', `/agency/me/packages/${pkg._id}/publish`, tok.ag1, { published: true }).expect(200);
    const b = (await api('post', '/bookings', tok.t3, { package: pkg._id, seats: 1, travellers: [{ name: 'Zed' }], phone: '03001234567' })).body.data;
    await settle();
    const agencyInbox = await api('get', '/notifications', tok.ag1);
    expect(agencyInbox.body.data.some((n) => n.type === 'booking_request')).toBe(true);
    expect(agencyInbox.body.meta.unread).toBeGreaterThan(0);
    await api('patch', `/agency/me/bookings/${b._id}/accept`, tok.ag1).expect(200);
    await settle();
    const mine = await api('get', '/notifications', tok.t3);
    expect(mine.body.data.map((n) => n.type)).toContain('booking_accepted');
    expect((await api('get', '/notifications', tok.t2)).body.data.some((n) => n.type === 'booking_accepted')).toBe(false);
    const n = mine.body.data[0];
    expect((await api('patch', `/notifications/${n._id}/read`, tok.t2)).status).toBe(404); // not yours
    expect((await api('patch', `/notifications/${n._id}/read`, tok.t3)).status).toBe(200);
    const before = (await api('get', '/notifications', tok.t3)).body.meta.unread;
    expect((await api('post', '/notifications/read-all', tok.t3)).body.data.updated).toBe(before);
    expect((await api('get', '/notifications?unread=true', tok.t3)).body.data).toHaveLength(0);
    expect((await api('get', '/notifications')).status).toBe(401);
  });
  test('are pushed live to the user over their private socket channel', async () => {
    const sock = connect(`http://localhost:${port}`, { auth: { token: tok.t2 }, transports: ['websocket'], forceNew: true });
    await new Promise((r) => sock.on('connect', r));
    const got = new Promise((r) => sock.once('notification', r));
    await require('../src/services/notificationService').notify(ids.t2, { type: 'test', title: 'Hello' });
    expect((await got).title).toBe('Hello');
    sock.close();
    expect(await Notification.countDocuments({ user: ids.t2, type: 'test' })).toBe(1);
  });
});

describe('SOS', () => {
  let alert;
  beforeAll(async () => {
    const pkg = (await api('post', '/agency/me/packages', tok.ag1, { title: 'Fairy Meadows', price: 3000, departureDate: day(1), returnDate: day(3), maxCapacity: 5, included: ['x'], itinerary: [{ title: 'A' }] })).body.data;
    trip = await tripSvc.ensureForPackage({ _id: pkg._id, agency: agency1._id }); code = trip.tripId;
    await Guide.create({ agency: agency1._id, name: 'Karim', phone: '0301123' });
    const g = await Guide.findOne({ name: 'Karim' });
    await require('../src/models/Trip').updateOne({ _id: trip._id }, { guides: [g._id] });
    await Booking.create({ package: pkg._id, agency: agency1._id, tourist: ids.t1, seats: 1, travellers: [{ name: 'T' }], phone: '0300', pricePerPerson: 1, totalAmount: 1, status: 'confirmed', paymentStatus: 'verified', trip: trip._id, tripId: code });
  });
  test('only a confirmed traveller can raise one; guide contacts are returned; duplicates blocked', async () => {
    expect((await api('post', `/trips/${code}/sos`, tok.t3, { message: 'help' })).status).toBe(404);
    expect((await api('post', `/trips/${code}/sos`, tok.ag1, {})).status).toBe(403);
    expect((await api('post', `/trips/${code}/sos`, tok.t1, { lat: 36.3 })).status).toBe(400); // lat without lng
    const res = await api('post', `/trips/${code}/sos`, tok.t1, { message: 'Vehicle broke down', lat: 36.3, lng: 74.6 });
    expect(res.status).toBe(201); alert = res.body.data;
    expect(res.body.data.guides[0]).toMatchObject({ name: 'Karim', phone: '0301123' });
    expect((await api('post', `/trips/${code}/sos`, tok.t1, { message: 'again' })).status).toBe(409);
  });
  test('the agency is alerted and handles it; others cannot see or change it', async () => {
    await settle();
    expect((await api('get', '/notifications', tok.ag1)).body.data.some((n) => n.type === 'sos')).toBe(true);
    const list = await api('get', '/agency/me/sos?status=open', tok.ag1);
    expect(list.body.data[0]).toMatchObject({ message: 'Vehicle broke down', lat: 36.3 });
    expect(list.body.data[0].user.name).toBeTruthy();
    expect((await api('get', '/agency/me/sos', tok.t1)).status).toBe(403);
    expect((await api('patch', `/sos/${alert._id}/acknowledge`, tok.t1)).status).toBe(403);
    expect((await api('get', '/sos/manage', tok.admin)).status).toBe(403);
    expect((await api('get', '/sos/manage', tok.sa)).status).toBe(200);
    expect((await api('patch', `/sos/${alert._id}/acknowledge`, tok.ag1)).status).toBe(200);
    expect((await api('patch', `/sos/${alert._id}/acknowledge`, tok.ag1)).status).toBe(409);
    expect((await api('patch', `/sos/${alert._id}/resolve`, tok.ag1)).status).toBe(200);
    await settle();
    expect((await api('get', '/notifications', tok.t1)).body.data.map((n) => n.type)).toContain('sos_update');
    expect((await api('post', `/trips/${code}/sos`, tok.t1, { message: 'new one' })).status).toBe(201); // allowed again after resolution
  });
});

describe('trip planner and budget data', () => {
  let plan;
  test('plans are private, validated and limited to published destinations', async () => {
    const draft = await Destination.findOne({ slug: 'draft-place' });
    expect((await api('post', '/plans', null, { title: 'x' })).status).toBe(401);
    expect((await api('post', '/plans', tok.t1, { title: 'Bad', days: [{ stops: [{ destination: String(draft._id) }] }] })).status).toBe(400);
    const res = await api('post', '/plans', tok.t1, { title: 'Hunza week', travellers: 2, days: [{ title: 'Arrival', stops: [{ destination: String(dest._id), note: 'Sunset' }] }] });
    expect(res.status).toBe(201); plan = res.body.data;
    const full = (await api('get', `/plans/${plan._id}`, tok.t1)).body.data;
    expect(full.days[0].stops[0].destination).toMatchObject({ name: 'Attabad Lake', lat: 36.32, lng: 74.86 });
    expect((await api('get', `/plans/${plan._id}`, tok.t2)).status).toBe(404);
    expect((await api('patch', `/plans/${plan._id}`, tok.t2, { title: 'hijack' })).status).toBe(404);
    expect((await api('delete', `/plans/${plan._id}`, tok.t2)).status).toBe(404);
    expect((await api('get', '/plans', tok.t2)).body.data).toHaveLength(0);
    expect((await api('get', '/plans', tok.t1)).body.data[0]).toMatchObject({ title: 'Hunza week', dayCount: 1, stopCount: 1 });
  });
  test('update and delete work for the owner', async () => {
    expect((await api('patch', `/plans/${plan._id}`, tok.t1, { title: 'Renamed', days: [] })).body.data.title).toBe('Renamed');
    expect((await api('delete', `/plans/${plan._id}`, tok.t1)).status).toBe(204);
  });
  test('lodging price stats come from approved listings', async () => {
    const res = await api('get', `/planner/lodging-prices?region=${region._id}`);
    expect(res.body.data).toMatchObject({ avg: 10000, min: 8000, max: 12000, count: 2 });
    expect((await api('get', '/planner/lodging-prices?region=64b000000000000000000000')).body.data.count).toBe(0);
  });
});
