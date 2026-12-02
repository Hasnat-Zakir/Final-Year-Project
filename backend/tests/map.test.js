const request = require('supertest');
const h = require('./helpers');
const app = require('../src/app');
const Region = require('../src/models/Region');
const Destination = require('../src/models/Destination');
const Property = require('../src/models/Property');

const api = (m, url, body) => { const r = request(app)[m](`/api/v1${url}`); return body ? r.send(body) : r; };
const pt = (lat, lng) => ({ type: 'Point', coordinates: [lng, lat] });
let region;

beforeAll(async () => {
  await h.startDb();
  const owner = await h.createUser('hotel_owner', 'o@t.com');
  region = await Region.create({ name: 'Hunza', slug: 'hunza', status: 'published' });
  await Destination.create([
    { name: 'Attabad Lake', slug: 'attabad-lake', region: region._id, category: 'lake', location: pt(36.32, 74.86), status: 'published' },
    { name: 'Baltit Fort', slug: 'baltit-fort', region: region._id, category: 'fort', location: pt(36.32, 74.67), status: 'published' },
    { name: 'Hidden Draft', slug: 'draft', region: region._id, category: 'lake', location: pt(36.3, 74.8), status: 'draft' },
    { name: 'Far Away', slug: 'far', region: region._id, category: 'peak', location: pt(35.3, 75.0), status: 'published' },
  ]);
  const base = { owner: owner._id, region: region._id, type: 'hotel', description: 'x', priceFrom: 1000 };
  await Property.create([
    { ...base, name: 'Approved Inn', slug: 'approved-inn', location: pt(36.31, 74.65), status: 'published', verification: 'approved' },
    { ...base, name: 'Pending Inn', slug: 'pending-inn', location: pt(36.31, 74.66), status: 'published', verification: 'pending' },
  ]);
});
afterAll(h.stopDb);
afterEach(() => vi.restoreAllMocks());

describe('map points', () => {
  test('exposes only published/approved places, with coordinates and links', async () => {
    const res = await api('get', '/map/points');
    expect(res.status).toBe(200);
    const names = res.body.data.map((p) => p.name).sort();
    expect(names).toEqual(['Approved Inn', 'Attabad Lake', 'Baltit Fort', 'Far Away']);
    const lake = res.body.data.find((p) => p.name === 'Attabad Lake');
    expect(lake).toMatchObject({ type: 'destination', lat: 36.32, lng: 74.86, url: '/destinations/attabad-lake' });
    expect(res.body.data.find((p) => p.name === 'Approved Inn').url).toBe('/stay/approved-inn');
  });
  test('type filter and validation', async () => {
    expect((await api('get', '/map/points?types=property')).body.data.map((p) => p.type)).toEqual(['property']);
    expect((await api('get', '/map/points?types=banks')).status).toBe(400);
  });
});

describe('nearby', () => {
  test('returns places within the radius, nearest first, with distances', async () => {
    const res = await api('get', '/map/nearby?lat=36.32&lng=74.67&radiusKm=30');
    expect(res.status).toBe(200);
    const names = res.body.data.map((p) => p.name);
    expect(names[0]).toBe('Baltit Fort');
    expect(names).toContain('Attabad Lake');
    expect(names).not.toContain('Far Away');
    expect(names).not.toContain('Pending Inn');
    expect(res.body.data[0].distanceKm).toBeLessThan(res.body.data.at(-1).distanceKm + 0.01);
  });
  test('rejects coordinates outside Gilgit-Baltistan and missing params', async () => {
    expect((await api('get', '/map/nearby?lat=10&lng=74')).status).toBe(400);
    expect((await api('get', '/map/nearby?lat=36.3')).status).toBe(400);
  });
});

describe('routing (OSRM proxy)', () => {
  const wp = [{ lat: 35.92, lng: 74.31 }, { lat: 36.32, lng: 74.67 }];
  const okBody = { code: 'Ok', routes: [{ distance: 123456, duration: 7200, geometry: { type: 'LineString', coordinates: [[74.31, 35.92], [74.67, 36.32]] }, legs: [{ distance: 123456, duration: 7200 }] }] };

  test('returns distance, duration and geometry; identical requests are cached', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => okBody });
    const res = await api('post', '/map/route', { waypoints: wp });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ distanceKm: 123.5, durationMin: 120 });
    expect(res.body.data.geometry.coordinates).toHaveLength(2);
    expect(spy.mock.calls[0][0]).toContain('/route/v1/driving/74.31000,35.92000;74.67000,36.32000');
    await api('post', '/map/route', { waypoints: wp });
    expect(spy).toHaveBeenCalledTimes(1);
  });
  test('validates waypoints (count, bounds)', async () => {
    const spy = vi.spyOn(globalThis, 'fetch');
    expect((await api('post', '/map/route', { waypoints: [wp[0]] })).status).toBe(400);
    expect((await api('post', '/map/route', { waypoints: [wp[0], { lat: 40, lng: 74 }] })).status).toBe(400);
    expect((await api('post', '/map/route', { waypoints: Array(11).fill(wp[0]) })).status).toBe(400);
    expect(spy).not.toHaveBeenCalled();
  });
  test('maps upstream failures to clear errors', async () => {
    const w = [{ lat: 35.1, lng: 74.1 }, { lat: 35.2, lng: 74.2 }];
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('timeout'));
    expect((await api('post', '/map/route', { waypoints: w })).status).toBe(502);
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({ ok: true, json: async () => ({ code: 'NoRoute' }) });
    expect((await api('post', '/map/route', { waypoints: w })).status).toBe(400);
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({ ok: false, json: async () => ({}) });
    expect((await api('post', '/map/route', { waypoints: w })).status).toBe(502);
  });
});
