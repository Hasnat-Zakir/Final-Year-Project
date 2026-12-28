const request = require('supertest');
const { startDb, stopDb } = require('./helpers');
const app = require('../src/app');
const Region = require('../src/models/Region');
const Destination = require('../src/models/Destination');
const CulturalCategory = require('../src/models/CulturalCategory');
const CulturalArticle = require('../src/models/CulturalArticle');

const page = async (p) => (await request(app).get('/api/v1/seo/page').query({ path: p })).body.data;

beforeAll(async () => {
  await startDb();
  const region = await Region.create({ name: 'Hunza', slug: 'hunza', summary: 'A valley.', status: 'published' });
  await Region.create({ name: 'Secret', slug: 'secret', status: 'draft' });
  await Destination.create({ name: 'Attabad Lake', slug: 'attabad-lake', region: region._id, category: 'lake', summary: 'Blue lake.', images: ['/uploads/a.jpg'], location: { type: 'Point', coordinates: [74.8, 36.3] }, status: 'published' });
  const cat = await CulturalCategory.create({ name: 'Languages', slug: 'languages', status: 'published' });
  await CulturalArticle.create({ category: cat._id, title: 'Shina', slug: 'shina', summary: 'A language.', body: '<h2>History</h2><p>Text</p>', status: 'published' });
});
afterAll(stopDb);

describe('seo', () => {
  test('home has title, description, canonical and Organization JSON-LD', async () => {
    const d = await page('/');
    expect(d.status).toBe(200);
    expect(d.title).toBeTruthy();
    expect(d.canonical).toMatch(/^https?:\/\/[^/]+$/);
    expect(d.jsonLd.map((j) => j['@type'])).toEqual(expect.arrayContaining(['Organization', 'WebSite', 'TouristDestination']));
  });
  test('destination page is unique and has TouristDestination + absolute OG image', async () => {
    const d = await page('/destinations/attabad-lake');
    expect(d.status).toBe(200);
    expect(d.h1).toBe('Attabad Lake');
    expect(d.title).toContain('Attabad Lake');
    expect(d.canonical).toMatch(/\/destinations\/attabad-lake$/);
    expect(d.image).toMatch(/^https?:\/\/.*\/uploads\/a\.jpg$/);
    const ld = d.jsonLd.find((j) => j['@type'] === 'TouristDestination');
    expect(ld.geo.latitude).toBe(36.3);
  });
  test('culture article resolves only under its own category', async () => {
    expect((await page('/culture/languages/shina')).status).toBe(200);
    expect((await page('/culture/food/shina')).status).toBe(404);
    expect((await page('/culture/languages/shina')).bodyHtml).toContain('<h2>History</h2>');
  });
  test('missing, unpublished and bogus pages are 404 and noindex', async () => {
    for (const p of ['/regions/secret', '/regions/nope', '/totally/unknown', '/destinations/attabad-lake/extra']) {
      const d = await page(p);
      expect(d.status).toBe(404);
      expect(d.indexable).toBe(false);
    }
  });
  test('admin and login pages are noindex but not 404', async () => {
    for (const p of ['/admin', '/admin/users', '/login', '/dashboard']) {
      const d = await page(p);
      expect(d.status).toBe(200);
      expect(d.indexable).toBe(false);
    }
  });
  test('sitemap lists public pages, never admin or drafts', async () => {
    const res = await request(app).get('/sitemap.xml');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/xml/);
    expect(res.text).toContain('<urlset');
    expect(res.text).toContain('/regions/hunza</loc>');
    expect(res.text).toContain('/culture/languages/shina</loc>');
    expect(res.text).toContain('/destinations/attabad-lake</loc>');
    expect(res.text).not.toMatch(/secret|\/admin|\/login/);
  });
  test('robots.txt blocks private areas and names the sitemap URL', async () => {
    const res = await request(app).get('/robots.txt');
    expect(res.text).toContain('Disallow: /admin');
    expect(res.text).toMatch(/Sitemap: https?:\/\/\S+\/sitemap\.xml/);
  });
});
