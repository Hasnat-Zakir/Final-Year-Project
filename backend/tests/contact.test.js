const request = require('supertest');
const h = require('./helpers');
const app = require('../src/app');
const ContactMessage = require('../src/models/ContactMessage');
const Notification = require('../src/models/Notification');

let tok = {}, ids = {};
const api = (m, url, t, body) => request(app)[m](`/api/v1${url}`).set(t ? { Authorization: `Bearer ${t}` } : {}).send(body);
const msg = { name: 'Ali Khan', email: 'ali@example.com', message: 'Is Fairy Meadows open in April?' };

beforeAll(async () => {
  await h.startDb();
  for (const [k, role, email] of [['tourist', 'tourist', 't@t.com'], ['admin', 'admin', 'a@t.com'], ['super', 'super_admin', 's@t.com'], ['owner', 'hotel_owner', 'o@t.com']]) {
    ids[k] = (await h.createUser(role, email))._id; tok[k] = (await h.login(request, app, email)).token;
  }
});
afterAll(h.stopDb);

describe('contact messages', () => {
  test('a visitor can write without logging in; admins and super admins are alerted, others are not', async () => {
    const res = await api('post', '/contact', null, { ...msg, page: '/stay' });
    expect(res.status).toBe(201);
    expect(await ContactMessage.countDocuments()).toBe(1);
    for (const k of ['admin', 'super']) expect(await Notification.countDocuments({ user: ids[k], type: 'contact_message' })).toBe(1);
    for (const k of ['tourist', 'owner']) expect(await Notification.countDocuments({ user: ids[k] })).toBe(0);
    expect((await ContactMessage.findOne()).user).toBeUndefined();
  });
  test('a logged-in sender is linked to their account', async () => {
    await api('post', '/contact', tok.tourist, { name: 'Tina', phone: '+92 300 1234567', message: 'Need help with my trip booking' });
    expect((await ContactMessage.findOne({ name: 'Tina' })).user.toString()).toBe(String(ids.tourist));
  });
  test('needs a way to reply, a real message, and valid fields', async () => {
    expect((await api('post', '/contact', null, { name: 'X Y', message: 'hello there' })).status).toBe(400);
    expect((await api('post', '/contact', null, { ...msg, message: 'hi' })).status).toBe(400);
    expect((await api('post', '/contact', null, { ...msg, email: 'nope' })).status).toBe(400);
    expect((await api('post', '/contact', null, { ...msg, message: 'x'.repeat(1600) })).status).toBe(400);
  });
  test('bots that fill the hidden field get a fake success and nothing is stored', async () => {
    const before = await ContactMessage.countDocuments();
    expect((await api('post', '/contact', null, { ...msg, website: 'http://spam' })).status).toBe(201);
    expect(await ContactMessage.countDocuments()).toBe(before);
  });
  test('only staff can read, update or delete messages', async () => {
    for (const k of ['tourist', 'owner']) expect((await api('get', '/contact-messages', tok[k])).status).toBe(403);
    expect((await api('get', '/contact-messages', null)).status).toBe(401);
    const list = await api('get', '/contact-messages', tok.admin);
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBe(2);
    expect(list.body.meta.unread).toBe(2);
    const id = list.body.data[0]._id;
    expect((await api('patch', `/contact-messages/${id}`, tok.admin, { status: 'replied' })).body.data.status).toBe('replied');
    expect((await api('patch', `/contact-messages/${id}`, tok.admin, { status: 'bogus' })).status).toBe(400);
    expect((await api('get', '/contact-messages?status=replied', tok.admin)).body.data.length).toBe(1);
    expect((await api('patch', `/contact-messages/${id}`, tok.admin, { status: 'archived' })).status).toBe(200);
    expect((await api('get', '/contact-messages', tok.admin)).body.data.length).toBe(1); // archived hidden by default
    expect((await api('delete', `/contact-messages/${id}`, tok.tourist)).status).toBe(403);
    expect((await api('delete', `/contact-messages/${id}`, tok.super)).status).toBe(204);
  });
  test('the admin overview counts new messages', async () => {
    const s = await api('get', '/admin/stats', tok.super);
    expect(s.status).toBe(200);
    expect(s.body.data.queues.newMessages).toBe(1);
  });
});
