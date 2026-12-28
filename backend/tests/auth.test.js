const request = require('supertest');
const h = require('./helpers');
const app = require('../src/app');
const User = require('../src/models/User');

beforeAll(h.startDb);
afterAll(h.stopDb);
beforeEach(h.clearUsers);

const reg = (o = {}) => request(app).post('/api/v1/auth/register').send({ name: 'Ali', email: 'ali@t.com', password: 'Passw0rd1', ...o });

describe('registration & login', () => {
  test('registers a tourist, hashes password, sets httpOnly refresh cookie, hides secrets', async () => {
    const res = await reg();
    expect(res.status).toBe(201);
    expect(res.body.data.user.role.name).toBe('tourist');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly/);
    const u = await User.findOne({ email: 'ali@t.com' }).select('+passwordHash');
    expect(u.passwordHash).not.toBe('Passw0rd1');
  });
  test('wrong emails are refused with a clear message, and typos get a suggestion', async () => {
    const bad = await reg({ email: 'not-an-email' });
    expect(bad.status).toBe(400);
    expect(bad.body.details.find((d) => d.field === 'email').message).toMatch(/Wrong email/);
    const typo = await reg({ email: 'ali@gmial.com' });
    expect(typo.status).toBe(400);
    expect(typo.body.details[0].message).toContain('ali@gmail.com');
    expect((await reg({ email: 'ali@nowhere.invalid' })).status).toBe(400);
    expect(await User.countDocuments()).toBe(0);
    expect((await reg({ email: 'ali@gmail.com' })).status).toBe(201);
  });
  test('cannot self-register as admin', async () => {
    expect((await reg({ role: 'super_admin' })).status).toBe(400);
  });
  test('rejects weak password and duplicate email', async () => {
    expect((await reg({ password: 'short' })).status).toBe(400);
    await reg();
    expect((await reg()).status).toBe(409);
  });
  test('login ok / wrong password / unknown email give same 401 message', async () => {
    await reg();
    const ok = await request(app).post('/api/v1/auth/login').send({ email: 'ali@t.com', password: 'Passw0rd1' });
    expect(ok.status).toBe(200);
    const bad = await request(app).post('/api/v1/auth/login').send({ email: 'ali@t.com', password: 'wrong' });
    const none = await request(app).post('/api/v1/auth/login').send({ email: 'x@t.com', password: 'wrong' });
    expect(bad.status).toBe(401);
    expect(none.body.message).toBe(bad.body.message);
  });
  test('suspended user cannot log in', async () => {
    await reg();
    await User.updateOne({ email: 'ali@t.com' }, { status: 'suspended' });
    expect((await request(app).post('/api/v1/auth/login').send({ email: 'ali@t.com', password: 'Passw0rd1' })).status).toBe(403);
  });
});

describe('tokens', () => {
  test('/me requires a valid token', async () => {
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/v1/auth/me').set('Authorization', 'Bearer junk')).status).toBe(401);
    const { token } = await h.login(request, app, (await reg()).body.data.user.email);
    expect((await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`)).status).toBe(200);
  });
  test('refresh rotates the token; reusing the old one revokes all sessions', async () => {
    const first = await reg();
    const c1 = first.headers['set-cookie'];
    const r1 = await request(app).post('/api/v1/auth/refresh').set('Cookie', c1);
    expect(r1.status).toBe(200);
    const c2 = r1.headers['set-cookie'];
    expect((await request(app).post('/api/v1/auth/refresh').set('Cookie', c1)).status).toBe(401); // reuse
    expect((await request(app).post('/api/v1/auth/refresh').set('Cookie', c2)).status).toBe(401); // revoked
  });
  test('logout invalidates the refresh token', async () => {
    const c = (await reg()).headers['set-cookie'];
    await request(app).post('/api/v1/auth/logout').set('Cookie', c);
    expect((await request(app).post('/api/v1/auth/refresh').set('Cookie', c)).status).toBe(401);
  });
});

describe('profile & passwords', () => {
  test('updates own profile but cannot change role via profile', async () => {
    const { data } = (await reg()).body;
    const res = await request(app).patch('/api/v1/auth/me').set('Authorization', `Bearer ${data.accessToken}`)
      .send({ name: 'Ali Khan', phone: '0300', role: 'super_admin' });
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Ali Khan');
    expect(res.body.data.role.name).toBe('tourist');
  });
  test('change password then old password fails', async () => {
    const { data } = (await reg()).body;
    const res = await request(app).post('/api/v1/auth/change-password').set('Authorization', `Bearer ${data.accessToken}`)
      .send({ currentPassword: 'Passw0rd1', newPassword: 'NewPass123' });
    expect(res.status).toBe(200);
    expect((await request(app).post('/api/v1/auth/login').send({ email: 'ali@t.com', password: 'Passw0rd1' })).status).toBe(401);
    expect((await request(app).post('/api/v1/auth/login').send({ email: 'ali@t.com', password: 'NewPass123' })).status).toBe(200);
  });
  test('forgot/reset flow: token is single-use and forgot never reveals existence', async () => {
    await reg();
    const mailer = require('../src/utils/mailer');
    const spy = vi.spyOn(mailer, 'sendMail');
    expect((await request(app).post('/api/v1/auth/forgot-password').send({ email: 'nobody@t.com' })).status).toBe(200);
    expect(spy).not.toHaveBeenCalled();
    await request(app).post('/api/v1/auth/forgot-password').send({ email: 'ali@t.com' });
    const token = /token=([a-f0-9]{64})/.exec(spy.mock.calls[0][0].text)[1];
    expect((await request(app).post('/api/v1/auth/reset-password').send({ token, password: 'Another123' })).status).toBe(200);
    expect((await request(app).post('/api/v1/auth/reset-password').send({ token, password: 'Another456' })).status).toBe(400);
    expect((await request(app).post('/api/v1/auth/login').send({ email: 'ali@t.com', password: 'Another123' })).status).toBe(200);
  });
});
