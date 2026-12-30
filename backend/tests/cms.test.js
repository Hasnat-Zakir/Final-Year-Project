const os = require('os');
const path = require('path');
const fs = require('fs');
process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-uploads-'));
const request = require('supertest');
const sharp = require('sharp');
const h = require('./helpers');
const app = require('../src/app');
const Role = require('../src/models/Role');

let sa, admin, tourist;
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const png = () => sharp({ create: { width: 2400, height: 1200, channels: 3, background: '#2F5D3A' } }).png().toBuffer();

beforeAll(async () => {
  await h.startDb();
  await h.createUser('super_admin'); await h.createUser('admin'); await h.createUser('tourist');
  sa = (await h.login(request, app, 'super_admin@t.com')).token;
  admin = (await h.login(request, app, 'admin@t.com')).token;
  tourist = (await h.login(request, app, 'tourist@t.com')).token;
});
afterAll(h.stopDb);

describe('website settings', () => {
  test('public read returns defaults from the DB and no internal fields', async () => {
    const res = await request(app).get('/api/v1/settings/public');
    expect(res.status).toBe(200);
    expect(res.body.data.siteName).toBeTruthy();
    expect(res.body.data._id).toBeUndefined();
    expect(res.body.data.contact.email).toBe('gbtourism005@gmail.com');
  });
  test('only settings:manage may update; partial update keeps sibling fields; cache refreshes', async () => {
    expect((await request(app).patch('/api/v1/settings').set(auth(admin)).send({ siteName: 'X' })).status).toBe(403);
    expect((await request(app).patch('/api/v1/settings').set(auth(tourist)).send({ siteName: 'X' })).status).toBe(403);
    await request(app).get('/api/v1/settings/public'); // warm cache
    await request(app).patch('/api/v1/settings').set(auth(sa)).send({ siteName: 'GB Test', contact: { email: 'a@b.com' } }).expect(200);
    await request(app).patch('/api/v1/settings').set(auth(sa)).send({ contact: { phones: ['0300'] } }).expect(200);
    const s = (await request(app).get('/api/v1/settings/public')).body.data;
    expect(s.siteName).toBe('GB Test');
    expect(s.contact.email).toBe('a@b.com');
    expect(s.contact.phones).toEqual(['0300']);
  });
  test('rejects bad colors and javascript: links', async () => {
    expect((await request(app).patch('/api/v1/settings').set(auth(sa)).send({ colors: { primary: 'red' } })).status).toBe(400);
    expect((await request(app).patch('/api/v1/settings').set(auth(sa)).send({ nav: [{ label: 'x', path: 'javascript:alert(1)' }] })).status).toBe(400);
  });
});

describe('homepage builder', () => {
  let ids = [];
  test('admin creates sections; config is validated per type', async () => {
    const hero = await request(app).post('/api/v1/homepage-sections').set(auth(admin))
      .send({ type: 'hero', title: 'Welcome', config: { images: ['/uploads/a.webp'], cta: { label: 'Explore', link: '/explore' } } });
    expect(hero.status).toBe(201);
    const txt = await request(app).post('/api/v1/homepage-sections').set(auth(admin)).send({ type: 'text', title: 'About', config: { body: 'hi' } });
    const cta = await request(app).post('/api/v1/homepage-sections').set(auth(admin)).send({ type: 'cta', title: 'Join', config: { text: 'x' } });
    ids = [hero, txt, cta].map((r) => r.body.data._id);
    const bad = await request(app).post('/api/v1/homepage-sections').set(auth(admin)).send({ type: 'hero', config: { images: ['javascript:x'] } });
    expect(bad.status).toBe(400);
    expect((await request(app).post('/api/v1/homepage-sections').set(auth(tourist)).send({ type: 'text' })).status).toBe(403);
  });
  test('public sees only enabled sections in order; disabling hides; reorder works', async () => {
    await request(app).patch(`/api/v1/homepage-sections/${ids[1]}`).set(auth(admin)).send({ enabled: false }).expect(200);
    let pub = (await request(app).get('/api/v1/homepage-sections')).body.data;
    expect(pub.map((s) => s.type)).toEqual(['hero', 'cta']);
    const all = await request(app).get('/api/v1/homepage-sections/manage').set(auth(admin));
    expect(all.body.data).toHaveLength(3);
    expect((await request(app).get('/api/v1/homepage-sections/manage')).status).toBe(401);
    await request(app).patch('/api/v1/homepage-sections/reorder').set(auth(admin)).send({ ids: [ids[2], ids[0], ids[1]] }).expect(200);
    pub = (await request(app).get('/api/v1/homepage-sections')).body.data;
    expect(pub.map((s) => s.type)).toEqual(['cta', 'hero']);
    expect((await request(app).patch('/api/v1/homepage-sections/reorder').set(auth(admin)).send({ ids: [ids[0]] })).status).toBe(400);
  });
  test('delete removes the section', async () => {
    await request(app).delete(`/api/v1/homepage-sections/${ids[2]}`).set(auth(admin)).expect(204);
    expect((await request(app).get('/api/v1/homepage-sections')).body.data).toHaveLength(1);
  });
});

describe('pages', () => {
  test('drafts are hidden from the public; publishing exposes them; scripts are stripped', async () => {
    const made = await request(app).post('/api/v1/pages').set(auth(admin))
      .send({ slug: 'about-us', title: 'About', body: '<p>Hello</p><script>alert(1)</script>' });
    expect(made.status).toBe(201);
    expect(made.body.data.body).not.toContain('<script>');
    expect((await request(app).get('/api/v1/pages/slug/about-us')).status).toBe(404);
    await request(app).patch(`/api/v1/pages/${made.body.data._id}`).set(auth(admin)).send({ status: 'published' }).expect(200);
    const pub = await request(app).get('/api/v1/pages/slug/about-us');
    expect(pub.status).toBe(200);
    expect(pub.body.data.body).toContain('Hello');
    expect((await request(app).post('/api/v1/pages').set(auth(admin)).send({ slug: 'about-us', title: 'dup' })).status).toBe(409);
  });
});

describe('media library', () => {
  let media;
  const up = (token, buf, name = 'pic.png', type = 'image/png') =>
    request(app).post('/api/v1/media').set(auth(token)).field('alt', 'Green').field('category', 'Landscapes').attach('file', buf, { filename: name, contentType: type });

  test('uploads, optimises to WebP <= 1920px, serves the file, and restricts access', async () => {
    expect((await up(tourist, await png())).status).toBe(403);
    const res = await up(admin, await png());
    expect(res.status).toBe(201);
    media = res.body.data;
    expect(media.mimeType).toBe('image/webp');
    expect(media.width).toBe(1920);
    expect(media.category).toBe('landscapes');
    expect((await request(app).get(media.url)).headers['content-type']).toBe('image/webp');
  });
  test('rejects non-images, disguised files and oversize uploads', async () => {
    expect((await up(admin, Buffer.from('hello'), 'a.txt', 'text/plain')).status).toBe(400);
    expect((await up(admin, Buffer.from('<script>alert(1)</script>'), 'evil.png', 'image/png')).status).toBe(400);
    expect((await up(admin, Buffer.alloc(9 * 1024 * 1024, 1), 'big.png', 'image/png')).status).toBe(413);
  });
  test('lists with filters, updates description, lists categories', async () => {
    expect((await request(app).get('/api/v1/media?category=landscapes').set(auth(admin))).body.meta.total).toBe(1);
    const upd = await request(app).patch(`/api/v1/media/${media._id}`).set(auth(admin)).send({ alt: 'Valley' });
    expect(upd.body.data.alt).toBe('Valley');
    expect((await request(app).get('/api/v1/media/categories').set(auth(admin))).body.data).toContain('landscapes');
  });
  test('in-use image cannot be deleted without force; replacing repoints references', async () => {
    const sec = await request(app).post('/api/v1/homepage-sections').set(auth(admin)).send({ type: 'banner', config: { image: media.url, text: 'x' } });
    expect((await request(app).delete(`/api/v1/media/${media._id}`).set(auth(admin))).status).toBe(409);
    const rep = await request(app).put(`/api/v1/media/${media._id}/file`).set(auth(admin)).attach('file', await png(), { filename: 'n.png', contentType: 'image/png' });
    expect(rep.status).toBe(200);
    expect(rep.body.data.url).not.toBe(media.url);
    const sections = (await request(app).get('/api/v1/homepage-sections')).body.data;
    expect(sections.find((s) => s._id === sec.body.data._id).config.image).toBe(rep.body.data.url);
    expect((await request(app).get(media.url)).status).toBe(404); // old file removed
    expect((await request(app).delete(`/api/v1/media/${media._id}?force=true`).set(auth(admin))).status).toBe(204);
  });
  test('admin role carries the needed permissions by default', async () => {
    const r = await Role.findOne({ name: 'admin' });
    expect(r.permissions).toEqual(expect.arrayContaining(['content:manage', 'media:manage']));
  });
});
