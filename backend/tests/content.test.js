const request = require('supertest');
const h = require('./helpers');
const app = require('../src/app');

let admin, tourist, region, region2;
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const post = (url, body, t = admin) => request(app).post(`/api/v1${url}`).set(auth(t)).send(body);

beforeAll(async () => {
  await h.startDb();
  await h.createUser('admin'); await h.createUser('tourist');
  admin = (await h.login(request, app, 'admin@t.com')).token;
  tourist = (await h.login(request, app, 'tourist@t.com')).token;
  region = (await post('/regions', { name: 'Hunza', languages: ['Burushaski'], lat: 36.32, lng: 74.65 })).body.data;
  region2 = (await post('/regions', { name: 'Skardu' })).body.data;
});
afterAll(h.stopDb);

describe('regions', () => {
  test('slug is generated; only staff may write; drafts are hidden from public', async () => {
    expect(region.slug).toBe('hunza');
    expect(region.lat).toBe(36.32);
    expect((await post('/regions', { name: 'X' }, tourist)).status).toBe(403);
    expect((await request(app).post('/api/v1/regions').send({ name: 'X' })).status).toBe(401);
    expect((await request(app).get('/api/v1/regions')).body.data).toHaveLength(0);
    expect((await request(app).get('/api/v1/regions/hunza')).status).toBe(404);
    await request(app).patch(`/api/v1/regions/${region._id}/publish`).set(auth(admin)).send({ published: true }).expect(200);
    expect((await request(app).get('/api/v1/regions/hunza')).status).toBe(200);
  });
  test('duplicate names get unique slugs', async () => {
    const dup = await post('/regions', { name: 'Hunza' });
    expect(dup.body.data.slug).toBe('hunza-2');
    await request(app).delete(`/api/v1/regions/${dup.body.data._id}`).set(auth(admin)).expect(204);
  });
  test('rejects coordinates outside Gilgit-Baltistan and lat without lng', async () => {
    expect((await post('/regions', { name: 'Bad', lat: 10, lng: 10 })).status).toBe(400);
    expect((await post('/regions', { name: 'Bad2', lat: 36 })).status).toBe(400);
  });
});

describe('destinations', () => {
  let d1, d2;
  beforeAll(async () => {
    await request(app).patch(`/api/v1/regions/${region2._id}/publish`).set(auth(admin)).send({ published: true });
    d1 = (await post('/destinations', { name: 'Attabad Lake', region: region._id, category: 'lake', lat: 36.3167, lng: 74.8667,
      bestSeason: ['summer', 'autumn'], summary: 'A lake formed by a landslide.', featured: true })).body.data;
    d2 = (await post('/destinations', { name: 'Satpara Lake', region: region2._id, category: 'lake', lat: 35.2258, lng: 75.6856, status: 'published' })).body.data;
    await request(app).patch(`/api/v1/destinations/${d1._id}`).set(auth(admin)).send({ nearby: [d2._id] });
    await request(app).patch(`/api/v1/destinations/${d1._id}/publish`).set(auth(admin)).send({ published: true });
  });
  test('requires region, category and coordinates', async () => {
    expect((await post('/destinations', { name: 'No coords', region: region._id, category: 'lake' })).status).toBe(400);
    expect((await post('/destinations', { name: 'Bad cat', region: region._id, category: 'moon', lat: 36, lng: 74 })).status).toBe(400);
  });
  test('public list filters by region slug, category, season, search; hides detail-only fields', async () => {
    const all = await request(app).get('/api/v1/destinations');
    expect(all.body.meta.total).toBe(2);
    expect(all.body.data[0].description).toBeUndefined();
    expect(all.body.data[0].region.name).toBeTruthy();
    expect((await request(app).get('/api/v1/destinations?region=hunza')).body.data.map((d) => d.slug)).toEqual(['attabad-lake']);
    expect((await request(app).get('/api/v1/destinations?region=nonexistent')).body.data).toHaveLength(0);
    expect((await request(app).get('/api/v1/destinations?season=summer')).body.data).toHaveLength(1);
    expect((await request(app).get('/api/v1/destinations?featured=true')).body.data).toHaveLength(1);
    expect((await request(app).get('/api/v1/destinations?q=landslide')).body.data).toHaveLength(1);
    expect((await request(app).get('/api/v1/destinations?limit=1&page=2')).body.data).toHaveLength(1);
  });
  test('detail includes lat/lng, region and published nearby places only', async () => {
    const det = (await request(app).get('/api/v1/destinations/attabad-lake')).body.data;
    expect(det.lat).toBe(36.3167);
    expect(det.region.slug).toBe('hunza');
    expect(det.nearby.map((n) => n.slug)).toEqual(['satpara-lake']);
    await request(app).patch(`/api/v1/destinations/${d2._id}/publish`).set(auth(admin)).send({ published: false });
    expect((await request(app).get('/api/v1/destinations/attabad-lake')).body.data.nearby).toHaveLength(0);
  });
  test('region with destinations cannot be deleted', async () => {
    expect((await request(app).delete(`/api/v1/regions/${region._id}`).set(auth(admin))).status).toBe(409);
  });
  test('staff list sees drafts; public does not', async () => {
    expect((await request(app).get('/api/v1/destinations/manage').set(auth(admin))).body.meta.total).toBe(2);
    expect((await request(app).get('/api/v1/destinations/manage')).status).toBe(401);
    expect((await request(app).get('/api/v1/destinations/manage?status=draft').set(auth(admin))).body.data).toHaveLength(1);
  });
});

describe('culture', () => {
  let cat, art;
  test('category + article lifecycle with filters', async () => {
    cat = (await post('/culture/categories', { name: 'Traditional Food' })).body.data;
    expect(cat.slug).toBe('traditional-food');
    art = (await post('/culture/articles', { category: cat._id, title: 'Chapshuro', summary: 'Filled flatbread', body: '<p>x</p><script>1</script>',
      regions: [region._id], communities: ['Burusho'], facts: [{ label: 'Origin', value: 'Hunza' }], sources: 'Editor review pending' })).body.data;
    expect(art.body).not.toContain('<script>');
    expect(art.needsReview).toBe(true);
    expect((await request(app).get('/api/v1/culture/articles')).body.data).toHaveLength(0);
    await request(app).patch(`/api/v1/culture/articles/${art._id}/publish`).set(auth(admin)).send({ published: true });
    const list = await request(app).get('/api/v1/culture/articles?category=traditional-food&region=hunza&community=burusho');
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].body).toBeUndefined();
    expect(list.body.data[0].category.slug).toBe('traditional-food');
    expect((await request(app).get('/api/v1/culture/articles?community=wakhi')).body.data).toHaveLength(0);
    const detail = (await request(app).get('/api/v1/culture/articles/chapshuro')).body.data;
    expect(detail.facts[0].label).toBe('Origin');
  });
  test('category with articles cannot be deleted; empty one can', async () => {
    expect((await request(app).delete(`/api/v1/culture/categories/${cat._id}`).set(auth(admin))).status).toBe(409);
    const empty = (await post('/culture/categories', { name: 'Languages' })).body.data;
    expect((await request(app).delete(`/api/v1/culture/categories/${empty._id}`).set(auth(admin))).status).toBe(204);
  });
  test('homepage "content" section validates its config', async () => {
    const ok = await post('/homepage-sections', { type: 'content', title: 'Featured', config: { source: 'destinations', limit: 4 } });
    expect(ok.status).toBe(201);
    expect(ok.body.data.config.featuredOnly).toBe(true);
    expect((await post('/homepage-sections', { type: 'content', config: { source: 'hotels' } })).status).toBe(400);
  });
});
