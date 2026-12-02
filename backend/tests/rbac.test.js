const request = require('supertest');
const h = require('./helpers');
const app = require('../src/app');
const Role = require('../src/models/Role');
const User = require('../src/models/User');

let sa, admin, tourist;
const auth = (t) => ({ Authorization: `Bearer ${t}` });

beforeAll(async () => {
  await h.startDb();
  await h.createUser('super_admin'); await h.createUser('admin'); await h.createUser('tourist');
  sa = (await h.login(request, app, 'super_admin@t.com')).token;
  admin = (await h.login(request, app, 'admin@t.com')).token;
  tourist = (await h.login(request, app, 'tourist@t.com')).token;
});
afterAll(h.stopDb);

describe('user management permissions', () => {
  test('tourist and plain admin cannot list users; super admin can', async () => {
    expect((await request(app).get('/api/v1/users').set(auth(tourist))).status).toBe(403);
    expect((await request(app).get('/api/v1/users').set(auth(admin))).status).toBe(403);
    const res = await request(app).get('/api/v1/users').set(auth(sa));
    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(3);
    expect(res.body.data[0].passwordHash).toBeUndefined();
  });
  test('unauthenticated gets 401', async () => {
    expect((await request(app).get('/api/v1/users')).status).toBe(401);
  });
  test('role grant takes effect: admin given user:read can list users but not write', async () => {
    const adminRole = await Role.findOne({ name: 'admin' });
    await request(app).patch(`/api/v1/users/roles/${adminRole._id}`).set(auth(sa))
      .send({ permissions: [...adminRole.permissions, 'user:read'] }).expect(200);
    expect((await request(app).get('/api/v1/users').set(auth(admin))).status).toBe(200);
    const t = await User.findOne({ email: 'tourist@t.com' });
    expect((await request(app).patch(`/api/v1/users/${t._id}`).set(auth(admin)).send({ status: 'suspended' })).status).toBe(403);
  });
});

describe('guards', () => {
  test('super admin can suspend a tourist; suspended token stops working', async () => {
    const t = await h.createUser('tourist', 'victim@t.com');
    const tok = (await h.login(request, app, 'victim@t.com')).token;
    await request(app).patch(`/api/v1/users/${t._id}`).set(auth(sa)).send({ status: 'suspended' }).expect(200);
    expect((await request(app).get('/api/v1/auth/me').set(auth(tok))).status).toBe(401);
  });
  test('cannot demote/suspend/delete self or the last super admin', async () => {
    const me = await User.findOne({ email: 'super_admin@t.com' });
    expect((await request(app).patch(`/api/v1/users/${me._id}`).set(auth(sa)).send({ role: 'tourist' })).status).toBe(400);
    expect((await request(app).delete(`/api/v1/users/${me._id}`).set(auth(sa))).status).toBe(400);
  });
  test('only super admin may assign admin roles', async () => {
    await Role.updateOne({ name: 'admin' }, { $addToSet: { permissions: 'user:write' } });
    const t = await User.findOne({ email: 'tourist@t.com' });
    expect((await request(app).patch(`/api/v1/users/${t._id}`).set(auth(admin)).send({ role: 'super_admin' })).status).toBe(403);
    expect((await request(app).patch(`/api/v1/users/${t._id}`).set(auth(admin)).send({ role: 'agency' })).status).toBe(200);
  });
});

describe('roles', () => {
  test('rejects unknown permissions; system roles protected; custom role lifecycle', async () => {
    expect((await request(app).post('/api/v1/users/roles').set(auth(sa)).send({ name: 'x', label: 'X', permissions: ['bogus'] })).status).toBe(400);
    const made = await request(app).post('/api/v1/users/roles').set(auth(sa)).send({ name: 'moderator', label: 'Moderator', permissions: ['review:moderate'] });
    expect(made.status).toBe(201);
    const tourRole = await Role.findOne({ name: 'tourist' });
    expect((await request(app).delete(`/api/v1/users/roles/${tourRole._id}`).set(auth(sa))).status).toBe(403);
    expect((await request(app).delete(`/api/v1/users/roles/${made.body.data._id}`).set(auth(sa))).status).toBe(204);
  });
});
