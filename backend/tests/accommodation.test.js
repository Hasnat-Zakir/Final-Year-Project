const request = require('supertest');
const h = require('./helpers');
const app = require('../src/app');
const Region = require('../src/models/Region');

let owner, owner2, admin, tourist, tourist2, region, prop, room;
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const api = (m, url, t, body) => request(app)[m](`/api/v1${url}`).set(auth(t)).send(body);

beforeAll(async () => {
  await h.startDb();
  for (const [r, e] of [['hotel_owner', 'owner@t.com'], ['hotel_owner', 'owner2@t.com'], ['admin', 'admin@t.com'], ['tourist', 'tourist@t.com'], ['tourist', 'tourist2@t.com']]) await h.createUser(r, e);
  const login = async (e) => (await h.login(request, app, e)).token;
  [owner, owner2, admin, tourist, tourist2] = await Promise.all(['owner@t.com', 'owner2@t.com', 'admin@t.com', 'tourist@t.com', 'tourist2@t.com'].map(login));
  region = await Region.create({ name: 'Hunza', slug: 'hunza', status: 'published' });
});
afterAll(h.stopDb);

describe('property lifecycle & moderation', () => {
  test('only hotel owners create properties; starts pending + draft and is not public', async () => {
    expect((await api('post', '/owner/properties', tourist, {})).status).toBe(403);
    const res = await api('post', '/owner/properties', owner, { name: 'Mountain View Hotel', type: 'hotel', region: region._id, lat: 36.32, lng: 74.65, facilities: ['wifi', 'heating'], address: 'Karimabad' });
    expect(res.status).toBe(201);
    prop = res.body.data;
    expect(prop.verification).toBe('pending');
    expect((await request(app).get('/api/v1/properties')).body.data).toHaveLength(0);
    expect((await request(app).get(`/api/v1/properties/${prop.slug}`)).status).toBe(404);
  });
  test('validates type, facilities and coordinates', async () => {
    const base = { name: 'X', type: 'hotel', region: region._id, lat: 36, lng: 74 };
    expect((await api('post', '/owner/properties', owner, { ...base, type: 'castle' })).status).toBe(400);
    expect((await api('post', '/owner/properties', owner, { ...base, facilities: ['jacuzzi'] })).status).toBe(400);
    expect((await api('post', '/owner/properties', owner, { ...base, lat: 0, lng: 0 })).status).toBe(400);
  });
  test('owners cannot touch each other\'s properties', async () => {
    expect((await api('patch', `/owner/properties/${prop._id}`, owner2, { summary: 'hack' })).status).toBe(403);
    expect((await api('get', `/owner/properties/${prop._id}`, owner2)).status).toBe(403);
  });
  test('public only after owner publishes AND admin approves; rejection needs reason and edit resubmits', async () => {
    await api('patch', `/owner/properties/${prop._id}/publish`, owner, { published: true }).expect(200);
    expect((await request(app).get('/api/v1/properties')).body.data).toHaveLength(0); // still pending
    expect((await api('patch', `/properties/${prop._id}/verify`, owner, { verification: 'approved' })).status).toBe(403);
    expect((await api('patch', `/properties/${prop._id}/verify`, admin, { verification: 'rejected' })).status).toBe(400);
    await api('patch', `/properties/${prop._id}/verify`, admin, { verification: 'rejected', reason: 'Add photos' }).expect(200);
    const edited = await api('patch', `/owner/properties/${prop._id}`, owner, { summary: 'Now with photos' });
    expect(edited.body.data.verification).toBe('pending');
    await api('patch', `/properties/${prop._id}/verify`, admin, { verification: 'approved' }).expect(200);
    const list = await request(app).get('/api/v1/properties');
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].description).toBeUndefined();
    expect((await api('get', '/properties/manage?verification=approved', admin)).body.data[0].owner.email).toBe('owner@t.com');
  });
});

describe('rooms and search', () => {
  test('owner adds rooms; priceFrom tracks the cheapest active room; filters work', async () => {
    expect((await api('post', `/owner/properties/${prop._id}/rooms`, owner2, { name: 'R', type: 'double', capacity: 2, pricePerNight: 1, totalUnits: 1 })).status).toBe(403);
    const r1 = await api('post', `/owner/properties/${prop._id}/rooms`, owner, { name: 'Double', type: 'double', capacity: 2, pricePerNight: 8000, totalUnits: 1 });
    expect(r1.status).toBe(201);
    room = r1.body.data;
    await api('post', `/owner/properties/${prop._id}/rooms`, owner, { name: 'Family', type: 'family', capacity: 5, pricePerNight: 15000, totalUnits: 2 }).expect(201);
    const get = async (qs) => (await request(app).get(`/api/v1/properties?${qs}`)).body.data;
    expect((await get('maxPrice=9000'))[0].priceFrom).toBe(8000);
    expect(await get('minPrice=9000')).toHaveLength(0);
    expect(await get('type=hotel&region=hunza&facilities=wifi,heating')).toHaveLength(1);
    expect(await get('facilities=wifi,generator')).toHaveLength(0);
    expect(await get('type=resort')).toHaveLength(0);
    expect(await get('q=Mountain')).toHaveLength(1);
    await api('patch', `/owner/rooms/${room._id}`, owner, { active: false }).expect(200);
    expect((await get('maxPrice=9000'))).toHaveLength(0); // cheapest active is now 15000
    await api('patch', `/owner/rooms/${room._id}`, owner, { active: true }).expect(200);
  });
  test('detail shows active rooms only', async () => {
    const d = (await request(app).get(`/api/v1/properties/${prop.slug}`)).body.data;
    expect(d.rooms).toHaveLength(2);
    expect(d.lat).toBe(36.32);
    expect(d.region.slug).toBe('hunza');
  });
});

describe('booking requests and inventory', () => {
  const body = (extra = {}) => ({ room: undefined, checkIn: day(10), checkOut: day(12), guests: 2, phone: '0300', ...extra });
  let b1, b2;

  test('only tourists request; dates and capacity are validated', async () => {
    expect((await api('post', '/room-bookings', owner, body({ room: room._id }))).status).toBe(403);
    expect((await api('post', '/room-bookings', tourist, body({ room: room._id, checkIn: day(-1), checkOut: day(1) }))).status).toBe(400);
    expect((await api('post', '/room-bookings', tourist, body({ room: room._id, checkIn: day(12), checkOut: day(10) }))).status).toBe(400);
    expect((await api('post', '/room-bookings', tourist, body({ room: room._id, checkIn: day(10), checkOut: day(60) }))).status).toBe(400);
    expect((await api('post', '/room-bookings', tourist, body({ room: room._id, guests: 9 }))).status).toBe(400); // needs 5 units, only 1
  });
  test('request snapshots price and total; availability endpoint reflects holds only after acceptance', async () => {
    const res = await api('post', '/room-bookings', tourist, body({ room: room._id }));
    expect(res.status).toBe(201);
    b1 = res.body.data;
    expect(b1.nights).toBe(2);
    expect(b1.totalPrice).toBe(16000);
    expect(b1.status).toBe('requested');
    const av = async () => (await request(app).get(`/api/v1/properties/${prop.slug}/availability?checkIn=${day(10)}&checkOut=${day(12)}&guests=2`)).body.data.rooms.find((r) => r.name === 'Double');
    expect((await av()).available).toBe(1);
    b2 = (await api('post', '/room-bookings', tourist2, body({ room: room._id }))).body.data; // second request for the same single room is allowed
    expect(b2.status).toBe('requested');
  });
  test('only the property owner may accept/reject', async () => {
    expect((await api('patch', `/owner/room-bookings/${b1._id}/accept`, owner2, {})).status).toBe(403);
    expect((await api('patch', `/owner/room-bookings/${b1._id}/accept`, tourist, {})).status).toBe(403);
  });
  test('concurrent accepts of two requests for the last room: exactly one wins (no overbooking)', async () => {
    const [r1, r2] = await Promise.all([
      api('patch', `/owner/room-bookings/${b1._id}/accept`, owner, { note: 'ok' }),
      api('patch', `/owner/room-bookings/${b2._id}/accept`, owner, {}),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
    const av = (await request(app).get(`/api/v1/properties/${prop.slug}/availability?checkIn=${day(10)}&checkOut=${day(12)}&guests=2`)).body.data.rooms.find((r) => r.name === 'Double');
    expect(av.available).toBe(0);
    expect(av.fits).toBe(false);
    expect((await api('post', '/room-bookings', tourist, body({ room: room._id }))).status).toBe(409); // sold out
  });
  test('partially overlapping dates are also blocked; adjacent dates are free', async () => {
    expect((await api('post', '/room-bookings', tourist, body({ room: room._id, checkIn: day(11), checkOut: day(13) }))).status).toBe(409);
    expect((await api('post', '/room-bookings', tourist, body({ room: room._id, checkIn: day(12), checkOut: day(14) }))).status).toBe(201); // checkout day is free
  });
  test('cancelling an accepted booking releases the nights; double cancel conflicts', async () => {
    const accepted = (await api('get', '/owner/room-bookings?status=accepted', owner)).body.data[0];
    expect(accepted.guest.email).toBeTruthy();
    const guestToken = accepted.guest.email === 'tourist@t.com' ? tourist : tourist2;
    expect((await api('patch', `/room-bookings/${accepted._id}/cancel`, guestToken, {})).body.data.status).toBe('cancelled');
    expect((await api('patch', `/room-bookings/${accepted._id}/cancel`, guestToken, {})).status).toBe(409);
    const av = (await request(app).get(`/api/v1/properties/${prop.slug}/availability?checkIn=${day(10)}&checkOut=${day(12)}&guests=2`)).body.data.rooms.find((r) => r.name === 'Double');
    expect(av.available).toBe(1);
  });
  test('rejecting works once; a guest cannot cancel someone else\'s booking; mine lists own', async () => {
    const mine = (await api('get', '/room-bookings/mine', tourist2)).body.data;
    expect(mine).toHaveLength(1); // tourist2 made exactly one request
    expect(mine[0].property.slug).toBe(prop.slug);
    const pending = (await api('get', '/owner/room-bookings?status=requested', owner)).body.data[0];
    const other = pending.guest.email === 'tourist@t.com' ? tourist2 : tourist;
    expect((await api('patch', `/room-bookings/${pending._id}/cancel`, other, {})).status).toBe(403);
    expect((await api('patch', `/owner/room-bookings/${pending._id}/reject`, owner, { note: 'Full' })).body.data.status).toBe('rejected');
    expect((await api('patch', `/owner/room-bookings/${pending._id}/reject`, owner, {})).status).toBe(409);
  });
  test('rooms and properties with future bookings cannot be deleted; units cannot drop below booked', async () => {
    const acc = (await api('get', '/owner/room-bookings?status=requested', owner)).body.data[0];
    await api('patch', `/owner/room-bookings/${acc._id}/accept`, owner, {}).expect(200);
    expect((await api('delete', `/owner/rooms/${room._id}`, owner)).status).toBe(409);
    expect((await api('delete', `/owner/properties/${prop._id}`, owner)).status).toBe(409);
    expect((await api('patch', `/owner/rooms/${room._id}`, owner, { totalUnits: 1 })).status).toBe(200);
  });
});
