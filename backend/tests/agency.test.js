const os = require('os');
const path = require('path');
const fs = require('fs');
process.env.PRIVATE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-private-'));
const request = require('supertest');
const sharp = require('sharp');
const h = require('./helpers');
const app = require('../src/app');
const Region = require('../src/models/Region');
const Destination = require('../src/models/Destination');
const TourPackage = require('../src/models/TourPackage');

let ag1, ag2, admin, tourist, agency1, dest;
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const api = (m, url, t, body) => { const r = request(app)[m](`/api/v1${url}`); if (t) r.set(auth(t)); return body ? r.send(body) : r; };
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const pkgBody = (extra = {}) => ({ title: 'Hunza Escape', price: 45000, departureDate: day(30), returnDate: day(35), maxCapacity: 10, included: ['Transport'], itinerary: [{ title: 'Arrival' }, { title: 'Karimabad' }], ...extra });

beforeAll(async () => {
  await h.startDb();
  for (const [r, e] of [['agency', 'ag1@t.com'], ['agency', 'ag2@t.com'], ['admin', 'admin@t.com'], ['tourist', 'tourist@t.com']]) await h.createUser(r, e);
  [ag1, ag2, admin, tourist] = await Promise.all(['ag1@t.com', 'ag2@t.com', 'admin@t.com', 'tourist@t.com'].map(async (e) => (await h.login(request, app, e)).token));
  const region = await Region.create({ name: 'Hunza', slug: 'hunza', status: 'published' });
  dest = await Destination.create({ name: 'Attabad Lake', slug: 'attabad-lake', region: region._id, category: 'lake', location: { type: 'Point', coordinates: [74.86, 36.32] }, status: 'published' });
});
afterAll(h.stopDb);

describe('agency profile & documents', () => {
  test('only agency accounts create one profile each; starts pending and hidden', async () => {
    expect((await api('post', '/agency', tourist, { name: 'X' })).status).toBe(403);
    const res = await api('post', '/agency', ag1, { name: 'Karakoram Tours', services: ['tours', 'trekking'], contact: { phone: '0300' } });
    expect(res.status).toBe(201);
    agency1 = res.body.data;
    expect(agency1.verification).toBe('pending');
    expect((await api('post', '/agency', ag1, { name: 'Again' })).status).toBe(409);
    expect((await api('post', '/agency', ag1, { name: 'Bad', services: ['piracy'] })).status).toBe(400);
    expect((await api('get', '/agencies')).body.data).toHaveLength(0);
    expect((await api('get', `/agencies/${agency1.slug}`)).status).toBe(404);
  });
  test('documents: PDF and image accepted (image re-encoded), fakes rejected, storage keys never exposed', async () => {
    const pdf = await api('post', '/agency/me/documents', ag1).field('name', 'License').attach('file', Buffer.from('%PDF-1.4 fake pdf body'), { filename: 'l.pdf', contentType: 'application/pdf' });
    expect(pdf.status).toBe(201);
    const png = await sharp({ create: { width: 50, height: 50, channels: 3, background: '#fff' } }).png().toBuffer();
    const img = await api('post', '/agency/me/documents', ag1).attach('file', png, { filename: 'cnic.png', contentType: 'image/png' });
    expect(img.body.data.documents[1].mimeType).toBe('image/webp');
    expect(JSON.stringify(img.body)).not.toContain('"key"');
    expect((await api('post', '/agency/me/documents', ag1).attach('file', Buffer.from('MZ evil'), { filename: 'a.pdf', contentType: 'application/pdf' })).status).toBe(400);
    expect((await api('post', '/agency/me/documents', ag1).attach('file', Buffer.from('hi'), { filename: 'a.txt', contentType: 'text/plain' })).status).toBe(400);
    agency1 = (await api('get', '/agency/me', ag1)).body.data;
    expect(agency1.documents).toHaveLength(2);
  });
  test('only the owner and moderators can download documents', async () => {
    const docId = agency1.documents[0]._id;
    await api('post', '/agency', ag2, { name: 'Other Agency' });
    expect((await api('get', `/agency/me/documents/${docId}`, ag1)).status).toBe(200);
    expect((await api('get', `/agency/me/documents/${docId}`, ag2)).status).toBe(404); // not found in *their* agency
    expect((await api('get', `/agencies/${agency1._id}/documents/${docId}`, ag2)).status).toBe(403);
    expect((await api('get', `/agencies/${agency1._id}/documents/${docId}`, tourist)).status).toBe(403);
    expect((await api('get', `/agencies/${agency1._id}/documents/${docId}`)).status).toBe(401);
    const mod = await api('get', `/agencies/${agency1._id}/documents/${docId}`, admin);
    expect(mod.status).toBe(200);
    expect(mod.headers['content-type']).toBe('application/pdf');
    expect(mod.headers['cache-control']).toMatch(/no-store/);
  });
  test('deleting a document removes it', async () => {
    const del = await api('delete', `/agency/me/documents/${agency1.documents[1]._id}`, ag1);
    expect(del.body.data.documents).toHaveLength(1);
  });
});

describe('verification', () => {
  test('rejection needs a reason; edit resubmits; approval makes it public with a verified listing', async () => {
    expect((await api('patch', `/agencies/${agency1._id}/verify`, ag1, { verification: 'approved' })).status).toBe(403);
    expect((await api('patch', `/agencies/${agency1._id}/verify`, admin, { verification: 'rejected' })).status).toBe(400);
    await api('patch', `/agencies/${agency1._id}/verify`, admin, { verification: 'rejected', reason: 'Licence unreadable' }).expect(200);
    expect((await api('patch', '/agency/me', ag1, { summary: 'Re-uploaded' })).body.data.verification).toBe('pending');
    expect((await api('get', '/agencies/manage?verification=pending', admin)).body.data.length).toBeGreaterThan(0);
    await api('patch', `/agencies/${agency1._id}/verify`, admin, { verification: 'approved' }).expect(200);
    const list = await api('get', '/agencies?service=trekking');
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].documents).toBeUndefined();
    const detail = (await api('get', `/agencies/${agency1.slug}`)).body.data;
    expect(detail.name).toBe('Karakoram Tours');
    expect(detail.documents).toBeUndefined();
  });
});

describe('guides & vehicles', () => {
  test('CRUD scoped to own agency; duplicate plate conflicts', async () => {
    const g = await api('post', '/agency/me/guides', ag1, { name: 'Ali', languages: ['Urdu', 'English'], experienceYears: 5 });
    expect(g.status).toBe(201);
    expect((await api('patch', `/agency/me/guides/${g.body.data._id}`, ag2, { name: 'Hacked' })).status).toBe(404);
    expect((await api('patch', `/agency/me/guides/${g.body.data._id}`, ag1, { phone: '0301' })).body.data.phone).toBe('0301');
    expect((await api('get', '/agency/me/guides', ag2)).body.data).toHaveLength(0);
    const v1 = await api('post', '/agency/me/vehicles', ag1, { type: 'jeep', plate: 'abc-123', capacity: 6 });
    expect(v1.body.data.plate).toBe('ABC-123');
    expect((await api('post', '/agency/me/vehicles', ag1, { type: 'van', plate: 'ABC-123', capacity: 9 })).status).toBe(409);
    expect((await api('post', '/agency/me/vehicles', ag1, { type: 'spaceship', plate: 'X', capacity: 1 })).status).toBe(400);
    expect((await api('delete', `/agency/me/guides/${g.body.data._id}`, ag1)).status).toBe(204);
  });
});

describe('tour packages', () => {
  let pkg;
  test('validation: dates, destinations; server computes duration and seats', async () => {
    expect((await api('post', '/agency/me/packages', ag1, pkgBody({ departureDate: day(-2), returnDate: day(3) }))).status).toBe(400);
    expect((await api('post', '/agency/me/packages', ag1, pkgBody({ returnDate: day(20) }))).status).toBe(400);
    expect((await api('post', '/agency/me/packages', ag1, pkgBody({ destinations: ['aaaaaaaaaaaaaaaaaaaaaaaa'] }))).status).toBe(400);
    expect((await api('post', '/agency/me/packages', tourist, pkgBody())).status).toBe(403);
    const res = await api('post', '/agency/me/packages', ag1, pkgBody({ destinations: [String(dest._id)], availableSeats: 999 }));
    expect(res.status).toBe(201);
    pkg = res.body.data;
    expect(pkg.durationDays).toBe(6);
    expect(pkg.availableSeats).toBe(10); // client-supplied seats ignored
    expect(pkg.itinerary.map((i) => i.day)).toEqual([1, 2]);
    expect(pkg.status).toBe('draft');
  });
  test('unverified agencies cannot publish; drafts are hidden', async () => {
    const p2 = (await api('post', '/agency/me/packages', ag2, pkgBody({ title: 'Other Trip' }))).body.data;
    expect((await api('patch', `/agency/me/packages/${p2._id}/publish`, ag2, { published: true })).status).toBe(403);
    expect((await api('get', '/packages')).body.data).toHaveLength(0);
  });
  test('published packages are public with filters; seats visible; owner isolation holds', async () => {
    expect((await api('patch', `/agency/me/packages/${pkg._id}/publish`, ag2, { published: true })).status).toBe(404);
    await api('patch', `/agency/me/packages/${pkg._id}/publish`, ag1, { published: true }).expect(200);
    const q = async (qs) => (await api('get', `/packages?${qs}`)).body.data;
    const all = await q('');
    expect(all).toHaveLength(1);
    expect(all[0].agency.name).toBe('Karakoram Tours');
    expect(all[0].description).toBeUndefined();
    expect(await q('destination=attabad-lake')).toHaveLength(1);
    expect(await q('destination=nowhere')).toHaveLength(0);
    expect(await q(`agency=${agency1.slug}`)).toHaveLength(1);
    expect(await q('maxPrice=40000')).toHaveLength(0);
    expect(await q('minPrice=40000&maxPrice=50000')).toHaveLength(1);
    expect(await q(`from=${day(40)}`)).toHaveLength(0);
    expect(await q(`to=${day(31)}`)).toHaveLength(1);
    expect(await q('q=Hunza')).toHaveLength(1);
    const d = (await api('get', `/packages/${pkg.slug}`)).body.data;
    expect(d.availableSeats).toBe(10);
    expect(d.destinations[0].slug).toBe('attabad-lake');
    expect(d.agency.verification).toBe('approved');
  });
  test('un-verifying the agency hides its packages without changing them', async () => {
    await api('patch', `/agencies/${agency1._id}/verify`, admin, { verification: 'pending' }).expect(200);
    expect((await api('get', '/packages')).body.data).toHaveLength(0);
    expect((await api('get', `/packages/${pkg.slug}`)).status).toBe(404);
    await api('patch', `/agencies/${agency1._id}/verify`, admin, { verification: 'approved' }).expect(200);
    expect((await api('get', '/packages')).body.data).toHaveLength(1);
  });
  test('capacity changes adjust seats atomically and never go below booked seats', async () => {
    const up = await api('patch', `/agency/me/packages/${pkg._id}`, ag1, { maxCapacity: 15 });
    expect(up.body.data.availableSeats).toBe(15);
    await TourPackage.updateOne({ _id: pkg._id }, { $inc: { availableSeats: -6 } }); // simulate 6 booked seats
    expect((await api('patch', `/agency/me/packages/${pkg._id}`, ag1, { maxCapacity: 5 })).status).toBe(409);
    const ok = await api('patch', `/agency/me/packages/${pkg._id}`, ag1, { maxCapacity: 8 });
    expect(ok.body.data.availableSeats).toBe(2);
    expect(ok.body.data.maxCapacity).toBe(8);
  });
  test('with booked seats: dates are locked and the package cannot be deleted', async () => {
    expect((await api('patch', `/agency/me/packages/${pkg._id}`, ag1, { departureDate: day(31), returnDate: day(36) })).status).toBe(409);
    expect((await api('patch', `/agency/me/packages/${pkg._id}`, ag1, { price: 50000 })).body.data.price).toBe(50000);
    expect((await api('delete', `/agency/me/packages/${pkg._id}`, ag1)).status).toBe(409);
  });
  test('an unbooked package can be deleted', async () => {
    const p = (await api('post', '/agency/me/packages', ag1, pkgBody({ title: 'Temp' }))).body.data;
    expect((await api('delete', `/agency/me/packages/${p._id}`, ag1)).status).toBe(204);
  });
});

describe('admin tour package management', () => {
  test('admin sees every package (including drafts), can hide, publish and delete; others cannot', async () => {
    const p = (await api('post', '/agency/me/packages', ag1, pkgBody({ title: 'Rama Admin Test' }))).body.data;
    expect((await api('get', '/packages/manage', tourist)).status).toBe(403);
    expect((await api('get', '/packages/manage', ag1)).status).toBe(403);
    const list = await api('get', '/packages/manage?q=Rama%20Admin', admin);
    expect(list.status).toBe(200);
    expect(list.body.data.map((x) => x.title)).toContain('Rama Admin Test');
    expect(list.body.data[0].agency.name).toBe('Karakoram Tours');
    expect((await api('get', '/packages/manage?status=published', admin)).body.data.map((x) => x.title)).not.toContain('Rama Admin Test');
    expect((await api('patch', `/packages/${p._id}/status`, admin, { status: 'published' })).status).toBe(200);
    expect((await api('get', `/packages/${p.slug}`)).status).toBe(200);
    expect((await api('patch', `/packages/${p._id}/status`, admin, { status: 'draft' })).status).toBe(200);
    expect((await api('get', `/packages/${p.slug}`)).status).toBe(404);
    expect((await api('patch', `/packages/${p._id}/status`, admin, { status: 'bogus' })).status).toBe(400);
    expect((await api('patch', `/packages/${p._id}/admin`, tourist, { title: 'x' })).status).toBe(403);
    const ed = await api('patch', `/packages/${p._id}/admin`, admin, { title: 'Rama Edited', price: 51000, summary: 'Changed by admin' });
    expect(ed.status).toBe(200);
    expect(ed.body.data.price).toBe(51000);
    expect((await api('get', `/packages/${p._id}/admin`, admin)).body.data.title).toBe('Rama Edited');
    expect((await api('patch', `/packages/${p._id}/admin`, admin, { price: -5 })).status).toBe(400);
    expect((await api('delete', `/packages/${p._id}/admin`, tourist)).status).toBe(403);
    expect((await api('delete', `/packages/${p._id}/admin`, admin)).status).toBe(204);
  });
});
