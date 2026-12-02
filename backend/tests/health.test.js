process.env.NODE_ENV = 'test';
const request = require('supertest');
const app = require('../src/app');

test('health endpoint responds', async () => {
  const res = await request(app).get('/api/v1/health');
  expect(res.status).toBe(200);
  expect(res.body.data.status).toBe('ok');
});

test('unknown route returns JSON 404', async () => {
  const res = await request(app).get('/api/v1/nope');
  expect(res.status).toBe(404);
  expect(res.body.success).toBe(false);
});

test('NoSQL operator keys are stripped from query', async () => {
  const express = require('express');
  const { applySecurity } = require('../src/middlewares/security');
  const a = express(); a.use(express.json()); applySecurity(a);
  a.post('/x', (req, res) => res.json({ q: req.query, b: req.body }));
  const res = await request(a).post('/x?$where=1&a=<script>x</script>').send({ $ne: 1, ok: 'y', n: { 'a.b': 1 } });
  expect(res.body.q.$where).toBeUndefined();
  expect(res.body.q.a).not.toContain('<script>');
  expect(res.body.b).toEqual({ ok: 'y', n: {} });
});
