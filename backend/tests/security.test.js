const request = require('supertest');
const jwt = require('jsonwebtoken');
const sharp = require('sharp');
const h = require('./helpers');
const app = require('../src/app');
const User = require('../src/models/User');
const Role = require('../src/models/Role');
const { cell } = require('../src/utils/csv');

const api = (m, url, t, body) => { const r = request(app)[m](`/api/v1${url}`); if (t) r.set({ Authorization: `Bearer ${t}` }); return body ? r.send(body) : r; };
let tok = {}, ids = {};

beforeAll(async () => {
  await h.startDb();
  for (const [k, role] of Object.entries({ tourist: 'tourist', agency: 'agency', hotel: 'hotel_owner', admin: 'admin', sa: 'super_admin' })) {
    await h.createUser(role, `${k}@t.com`);
    tok[k] = (await h.login(request, app, `${k}@t.com`)).token;
    ids[k] = (await api('get', '/auth/me', tok[k])).body.data._id;
  }
});
afterAll(h.stopDb);

describe('transport & headers', () => {
  test('security headers are set and framework is not advertised', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
    expect(res.headers['content-security-policy']).toBeDefined();
    expect(res.headers['strict-transport-security']).toBeDefined();
  });
  test('authenticated responses are never cacheable', async () => {
    expect((await api('get', '/auth/me', tok.tourist)).headers['cache-control']).toMatch(/no-store/);
  });
  test('refresh cookie is httpOnly + SameSite=Strict and scoped to the auth path', async () => {
    const { cookie } = await h.login(request, app, 'tourist@t.com');
    const c = cookie.find((x) => x.startsWith('refreshToken') || x.includes('refresh'));
    expect(c).toMatch(/HttpOnly/i); expect(c).toMatch(/SameSite=Strict/i); expect(c).toMatch(/Path=\/api\/v1\/auth/);
  });
  test('oversized JSON bodies are rejected', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'a@b.com', password: 'x'.repeat(2 * 1024 * 1024) });
    expect(res.status).toBe(413);
  });
  test('errors do not leak stack traces or internals; bad ids are 400 not 500', async () => {
    const res = await api('get', '/users/not-an-id', tok.sa);
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toMatch(/stack|node_modules|MongoServerError|CastError/);
    const nf = await request(app).get('/api/v1/nope');
    expect(nf.status).toBe(404); expect(JSON.stringify(nf.body)).not.toMatch(/stack/);
  });
});

describe('injection', () => {
  test('NoSQL operators in login are rejected', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: { $ne: null }, password: { $ne: null } });
    expect(res.status).toBe(400);
    expect((await request(app).post('/api/v1/auth/login').send({ email: 'tourist@t.com', password: { $gt: '' } })).status).toBe(400);
  });
  test('operators in query strings cannot widen a filter', async () => {
    const all = (await api('get', '/users?limit=100', tok.sa)).body.data.length;
    const res = await api('get', '/users?limit=100&role[$ne]=nothing&email[$regex]=.*', tok.sa);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(all); // operator keys dropped, not applied
  });
  test('stored XSS is neutralised on input (profile name and rich text)', async () => {
    const res = await api('patch', '/auth/me', tok.tourist, { name: 'Eve <script>alert(1)</script>' });
    expect(res.body.data.name).not.toMatch(/<script/i);
    const post = await api('post', '/blog', tok.admin, { title: 'T', body: '<p onclick="x()">hi</p><img src=x onerror=alert(1)><script>1</script>' });
    expect(post.body.data.body).not.toMatch(/onclick|onerror|<script/i);
  });
  test('passwords are not altered by HTML sanitising', async () => {
    const pw = 'Pa<ss>&w0rd9';
    expect((await request(app).post('/api/v1/auth/register').send({ name: 'Sym Bol', email: 'sym@t.com', password: pw })).status).toBe(201);
    expect((await request(app).post('/api/v1/auth/login').send({ email: 'sym@t.com', password: pw })).status).toBe(200);
    expect((await request(app).post('/api/v1/auth/login').send({ email: 'sym@t.com', password: 'Pa&lt;ss&gt;&amp;w0rd9' })).status).toBe(401);
  });
  test('CSV cells cannot carry spreadsheet formulas', () => {
    for (const bad of ['=HYPERLINK("http://evil")', '+1+1', '-2+3', '@SUM(A1)', '\tcmd']) expect(cell(bad).replace(/^"/, '')).toMatch(/^'/);
    expect(cell('plain')).toBe('plain');
    expect(cell('a,b')).toBe('"a,b"');
  });
});

describe('authentication', () => {
  const secret = 'test_access';
  test('tampered, unsigned, expired and wrong-type tokens are refused', async () => {
    const good = tok.tourist;
    const [hd, pl, sig] = good.split('.');
    expect((await api('get', '/auth/me', `${hd}.${pl}.${sig.slice(0, -2)}xx`)).status).toBe(401);
    const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${pl}.`;
    expect((await api('get', '/auth/me', none)).status).toBe(401);
    const forged = jwt.sign({ sub: ids.sa }, 'wrong-secret');
    expect((await api('get', '/auth/me', forged)).status).toBe(401);
    const expired = jwt.sign({ sub: ids.tourist }, secret, { expiresIn: -10 });
    expect((await api('get', '/auth/me', expired)).status).toBe(401);
    const refreshTyped = jwt.sign({ sub: ids.tourist }, 'test_refresh', { expiresIn: '1h' });
    expect((await api('get', '/auth/me', refreshTyped)).status).toBe(401);
    expect((await api('get', '/auth/me', 'Bearer')).status).toBe(401);
  });
  test('a disabled account loses access immediately', async () => {
    await h.createUser('tourist', 'gone@t.com');
    const t = (await h.login(request, app, 'gone@t.com')).token;
    expect((await api('get', '/auth/me', t)).status).toBe(200);
    await User.updateOne({ email: 'gone@t.com' }, { status: 'suspended' });
    expect((await api('get', '/auth/me', t)).status).toBe(401);
    expect((await h.login(request, app, 'gone@t.com')).res.status).toBe(403); // explicit, not a silent success
  });
  test('login does not reveal whether an email exists; reset request is uniform', async () => {
    const a = await request(app).post('/api/v1/auth/login').send({ email: 'tourist@t.com', password: 'WrongPass1' });
    const b = await request(app).post('/api/v1/auth/login').send({ email: 'ghost@t.com', password: 'WrongPass1' });
    expect(a.status).toBe(401); expect(b.status).toBe(401); expect(a.body.message).toBe(b.body.message);
    const f1 = await request(app).post('/api/v1/auth/forgot-password').send({ email: 'tourist@t.com' });
    const f2 = await request(app).post('/api/v1/auth/forgot-password').send({ email: 'ghost@t.com' });
    expect(f1.status).toBe(f2.status); expect(f1.body.message).toBe(f2.body.message);
  });
  test('password hashes and tokens never appear in API responses', async () => {
    const me = await api('get', '/auth/me', tok.tourist);
    const list = await api('get', '/users', tok.sa);
    for (const r of [me, list]) expect(JSON.stringify(r.body)).not.toMatch(/passwordHash|refreshTokens|resetToken/);
  });
});

describe('authorisation', () => {
  test('cannot self-register into privileged roles or mass-assign role/permissions', async () => {
    expect((await request(app).post('/api/v1/auth/register').send({ name: 'Mal Ory', email: 'mal@t.com', password: 'Passw0rd1', role: 'super_admin' })).status).toBe(400);
    expect((await request(app).post('/api/v1/auth/register').send({ name: 'Mal Two', email: 'mal2@t.com', password: 'Passw0rd1', role: 'admin' })).status).toBe(400);
    const before = (await User.findById(ids.tourist).populate('role')).role.name;
    await api('patch', '/auth/me', tok.tourist, { name: 'Still Tourist', role: 'super_admin', status: 'active', permissions: ['*'], email: 'x@y.com' });
    const after = await User.findById(ids.tourist).populate('role');
    expect(after.role.name).toBe(before);
    expect(after.email).toBe('tourist@t.com');
  });
  test('privileged roles cannot be edited by users without role:manage', async () => {
    const role = await Role.findOne({ name: 'tourist' });
    expect((await api('patch', `/users/roles/${role._id}`, tok.admin, { permissions: ['*'] })).status).toBe(403);
    expect((await api('patch', `/users/${ids.tourist}`, tok.admin, { role: String((await Role.findOne({ name: 'super_admin' }))._id) })).status).toBe(403);
  });
  const ADMIN_ONLY = [
    ['get', '/admin/stats'], ['get', '/admin/reports/bookings.csv'], ['get', '/admin/reports/payments.csv'], ['get', '/users'], ['get', '/users/roles'],
    ['get', '/payment-methods/manage'], ['get', '/payments/manage'], ['get', '/payments/report'], ['get', '/bookings/manage'], ['get', '/sos/manage'],
    ['get', '/reviews/manage'], ['get', '/properties/manage'], ['get', '/agencies/manage'], ['get', '/media'], ['get', '/homepage-sections/manage'], ['get', '/blog/manage'],
  ];
  test.each(ADMIN_ONLY)('%s %s: anonymous 401, tourist/agency/hotel owner 403', async (method, url) => {
    expect((await api(method, url)).status).toBe(401);
    for (const k of ['tourist', 'agency', 'hotel']) expect((await api(method, url, tok[k])).status).toBe(403);
  });
  test('the moderation admin role cannot see finance or user data', async () => {
    for (const url of ['/admin/stats', '/users', '/payments/manage', '/payment-methods/manage', '/sos/manage', '/bookings/manage']) expect((await api('get', url, tok.admin)).status).toBe(403);
    for (const url of ['/properties/manage', '/agencies/manage', '/reviews/manage', '/blog/manage']) expect((await api('get', url, tok.admin)).status).toBe(200);
  });
  test('role-specific endpoints reject other roles', async () => {
    expect((await api('post', '/bookings', tok.agency, {})).status).toBe(403);
    expect((await api('get', '/agency/me/bookings', tok.tourist)).status).toBe(403);
    expect((await api('get', '/owner/properties', tok.tourist)).status).toBe(403);
    expect((await api('get', '/trips/mine', tok.hotel)).status).toBe(403);
  });
});

describe('uploads', () => {
  test('SVG/HTML/script uploads are rejected even with an image extension or MIME', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    for (const [name, type, buf] of [['a.svg', 'image/svg+xml', svg], ['a.png', 'image/png', svg], ['a.png', 'image/png', Buffer.from('<html><script>1</script></html>')], ['a.exe', 'application/octet-stream', Buffer.from('MZ')]]) {
      const res = await api('post', '/media', tok.sa).attach('file', buf, { filename: name, contentType: type });
      expect(res.status).toBe(400);
    }
  });
  test('valid images are re-encoded (metadata stripped) and served from /uploads only', async () => {
    const png = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#123456' } }).withMetadata({ exif: { IFD0: { Copyright: 'secret-gps' } } }).png().toBuffer();
    const res = await api('post', '/media', tok.sa).attach('file', png, { filename: 'ok.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
    const file = await request(app).get(res.body.data.url);
    expect(file.status).toBe(200);
    expect(file.body.toString('latin1')).not.toContain('secret-gps');
  });
});

// Keep last: exhausts the shared auth rate limiter for this process.
describe('abuse protection', () => {
  test('brute-force login attempts are rate limited', async () => {
    const codes = [];
    for (let i = 0; i < 40; i += 1) codes.push((await request(app).post('/api/v1/auth/login').send({ email: 'tourist@t.com', password: `Wrong${i}pass1` })).status);
    expect(codes).toContain(429);
    expect(codes.indexOf(429)).toBeLessThanOrEqual(32);
  });
});
