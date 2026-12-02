const request = require('supertest');
const h = require('./helpers');
const app = require('../src/app');
const mongoose = require('mongoose');
const Agency = require('../src/models/Agency');
const Region = require('../src/models/Region');
const Booking = require('../src/models/Booking');
const Payment = require('../src/models/Payment');
const Destination = require('../src/models/Destination');
const TourPackage = require('../src/models/TourPackage');
const Property = require('../src/models/Property');
const statsSvc = require('../src/services/statsService');

const api = (m, url, t, body) => { const r = request(app)[m](`/api/v1${url}`); if (t) r.set({ Authorization: `Bearer ${t}` }); return body ? r.send(body) : r; };
const pt = (lat, lng) => ({ type: 'Point', coordinates: [lng, lat] });
let tok = {}, ids = {}, agency, pkg;

beforeAll(async () => {
  await h.startDb();
  for (const [k, role] of Object.entries({ tourist: 'tourist', agency: 'agency', admin: 'admin', sa: 'super_admin' })) {
    await h.createUser(role, `${k}@t.com`);
    tok[k] = (await h.login(request, app, `${k}@t.com`)).token;
    ids[k] = (await api('get', '/auth/me', tok[k])).body.data._id;
  }
  agency = (await api('post', '/agency', tok.agency, { name: 'Karakoram Tours', services: ['tours'], contact: { phone: '0300' } })).body.data;
  await Agency.updateMany({}, { verification: 'approved' });
  const d = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  pkg = (await api('post', '/agency/me/packages', tok.agency, { title: 'Hunza Escape', price: 45000, departureDate: d(30), returnDate: d(35), maxCapacity: 10, included: ['x'], itinerary: [{ title: 'A' }] })).body.data;
  const base = { package: pkg._id, agency: agency._id, tourist: ids.tourist, travellers: [{ name: 'T' }], phone: '0300', pricePerPerson: 45000 };
  const b1 = await Booking.create({ ...base, seats: 2, totalAmount: 90000, status: 'confirmed', paymentStatus: 'verified', tripId: 'GB-2026-AAAAAA' });
  await Booking.create({ ...base, seats: 1, totalAmount: 45000, status: 'requested', paymentStatus: 'unpaid' });
  await Payment.create({ booking: b1._id, tourist: ids.tourist, agency: agency._id, method: 'easypaisa', amount: 90000, transactionRef: '=CMD|X', status: 'verified', verifiedAt: new Date(), activeRef: 'easypaisa:=CMD|X' });
  await Payment.create({ booking: b1._id, tourist: ids.tourist, agency: agency._id, method: 'jazzcash', amount: 45000, transactionRef: 'JC1', status: 'pending_verification', activeRef: 'jazzcash:JC1' });
});
afterAll(h.stopDb);

describe('admin dashboard stats', () => {
  test('requires report:read', async () => {
    expect((await api('get', '/admin/stats')).status).toBe(401);
    expect((await api('get', '/admin/stats', tok.admin)).status).toBe(403);
    expect((await api('get', '/admin/stats', tok.sa)).status).toBe(200);
  });
  test('reports accurate counts, revenue, queues and 30-day series', async () => {
    const s = (await api('get', '/admin/stats', tok.sa)).body.data;
    expect(s.users.byRole).toMatchObject({ tourist: 1, agency: 1, admin: 1, super_admin: 1 });
    expect(s.users.total).toBe(4);
    expect(s.tourBookings).toMatchObject({ confirmed: 1, requested: 1 });
    expect(s.payments.verifiedRevenue).toBe(90000);
    expect(s.queues).toMatchObject({ pendingPayments: 1, pendingAgencies: 0, openSos: 0 });
    expect(s.series.bookingsPerDay).toHaveLength(30);
    expect(s.series.bookingsPerDay.at(-1).value).toBe(2);
    expect(s.series.revenuePerDay.at(-1).value).toBe(90000);
    expect(s.topPackages[0]).toMatchObject({ title: 'Hunza Escape', bookings: 1, seats: 2 });
    expect(s.content.packages).toBe(0);
  });
  test('results are cached briefly', async () => {
    const a = (await api('get', '/admin/stats', tok.sa)).body.data.generatedAt;
    expect((await api('get', '/admin/stats', tok.sa)).body.data.generatedAt).toBe(a);
  });
});

describe('CSV reports', () => {
  test('permission-gated, download headers, formula-safe cells', async () => {
    expect((await api('get', '/admin/reports/payments.csv', tok.admin)).status).toBe(403);
    const res = await api('get', '/admin/reports/payments.csv', tok.sa);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="payments-\d{4}-\d{2}-\d{2}\.csv"/);
    expect(res.headers['cache-control']).toMatch(/no-store/);
    const lines = res.text.replace(/^﻿/, '').split('\r\n');
    expect(lines[0]).toContain('Transaction ref');
    expect(lines).toHaveLength(3);
    expect(res.text).toContain("'=CMD|X"); // neutralised formula
    expect(res.text).not.toMatch(/,=CMD/);
  });
  test('bookings report and date filtering', async () => {
    const all = await api('get', '/admin/reports/bookings.csv', tok.sa);
    expect(all.text.split('\r\n')).toHaveLength(3);
    expect(all.text).toContain('GB-2026-AAAAAA');
    const none = await api('get', '/admin/reports/bookings.csv?from=2000-01-01&to=2000-01-02', tok.sa);
    expect(none.text.replace(/^﻿/, '').split('\r\n')).toHaveLength(1);
    expect((await api('get', '/admin/reports/bookings.csv?from=garbage', tok.sa)).status).toBe(400);
  });
});

describe('API documentation', () => {
  test('OpenAPI spec is generated from the real routes, validators and access rules', async () => {
    const res = await request(app).get('/api/v1/docs/openapi.json');
    expect(res.status).toBe(200);
    const spec = res.body;
    expect(spec.openapi).toMatch(/^3\./);
    expect(Object.keys(spec.paths).length).toBeGreaterThan(120);
    expect(spec.paths['/health'].get['x-access']).toBe('public');
    const book = spec.paths['/bookings'].post;
    expect(book['x-access']).toEqual({ roles: ['tourist'], permissions: null });
    expect(book.requestBody.content['application/json'].schema.required).toEqual(expect.arrayContaining(['package', 'seats', 'travellers', 'phone']));
    expect(book.requestBody.content['application/json'].schema.properties.seats).toMatchObject({ type: 'integer', minimum: 1, maximum: 20 });
    expect(spec.paths['/payments/manage'].get['x-access'].permissions).toEqual(['payment:verify:any']);
    expect(spec.paths['/bookings/{id}/payments'].post.requestBody.content['multipart/form-data']).toBeDefined();
    expect(spec.paths['/bookings/{id}/cancel'].patch.parameters[0]).toMatchObject({ name: 'id', in: 'path', required: true });
    expect(spec.paths['/admin/stats'].get.security).toEqual([{ bearerAuth: [] }]);
  });
  test('every documented non-public operation really enforces authentication', async () => {
    const spec = (await request(app).get('/api/v1/docs/openapi.json')).body;
    const probes = [];
    for (const [path, ms] of Object.entries(spec.paths)) {
      for (const [method, op] of Object.entries(ms)) {
        if (op['x-access'] === 'public' || path.includes('docs')) continue;
        probes.push([method, path.replace(/\{\w+\}/g, '64b000000000000000000000')]);
      }
    }
    expect(probes.length).toBeGreaterThan(60);
    const failures = [];
    for (const [method, path] of probes) {
      const r = await request(app)[method](`/api/v1${path}`).send({});
      if (r.status !== 401) failures.push(`${method.toUpperCase()} ${path} -> ${r.status}`);
    }
    expect(failures).toEqual([]);
  });
  test('docs page and viewer are served', async () => {
    const page = await request(app).get('/api/v1/docs/');
    expect(page.status).toBe(200); expect(page.text).toContain('viewer.js');
    const js = await request(app).get('/api/v1/docs/viewer.js');
    expect(js.status).toBe(200); expect(js.headers['content-type']).toMatch(/javascript/);
  });
});

describe('query performance: hot paths use indexes', () => {
  const winning = (plan) => JSON.stringify(plan.queryPlanner.winningPlan);
  const noScan = (plan) => expect(winning(plan)).not.toContain('COLLSCAN');

  test('public listings, bookings and geo queries are index-backed', async () => {
    await Promise.all([Destination, TourPackage, Property, Booking, Payment].map((M) => M.init()));
    const region = await Region.create({ name: 'R', slug: 'r', status: 'published' });
    await Destination.insertMany(Array.from({ length: 300 }, (_, i) => ({ name: `D${i}`, slug: `d${i}`, region: region._id, category: 'lake', location: pt(35 + (i % 100) / 100, 74 + (i % 100) / 100), status: i % 2 ? 'published' : 'draft' })));
    noScan(await Destination.find({ status: 'published', region: region._id }).sort('name').limit(12).explain('queryPlanner'));
    noScan(await Destination.find({ location: { $near: { $geometry: pt(35.5, 74.5), $maxDistance: 20000 } } }).explain('queryPlanner'));
    noScan(await Destination.findOne({ slug: 'd5' }).explain('queryPlanner'));
    noScan(await Booking.find({ tourist: ids.tourist }).sort('-createdAt').explain('queryPlanner'));
    noScan(await Booking.find({ agency: agency._id, status: 'requested' }).explain('queryPlanner'));
    noScan(await Payment.find({ agency: agency._id, status: 'pending_verification' }).explain('queryPlanner'));
    noScan(await Payment.find({ tourist: ids.tourist }).explain('queryPlanner'));
  });
  test('list endpoints cap page size', async () => {
    const res = await request(app).get('/api/v1/destinations?limit=100000');
    expect(res.status).toBe(200);
    expect(res.body.meta.limit).toBeLessThanOrEqual(100);
  });
  test('stats overview stays fast on its own', async () => {
    const t0 = Date.now();
    await statsSvc.overview();
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(mongoose.connection.readyState).toBe(1);
  });
});
