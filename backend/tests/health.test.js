process.env.NODE_ENV = 'test';
const request = require('supertest');
const app = require('../src/app');
const { startDb, stopDb } = require('./helpers');

describe('health', () => {
  test('reports 503 while the database is not connected', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(503);
    expect(res.body.data.database).toBe('disconnected');
  });
  test('reports ok when the database is connected', async () => {
    await startDb();
    try {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('ok');
      expect(res.body.data.database).toBe('connected');
    } finally { await stopDb(); }
  });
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

test('refresh and logout refuse requests from another website', async () => {
  const bad = await request(app).post('/api/v1/auth/refresh').set('Origin', 'https://evil.example');
  expect(bad.status).toBe(403);
  const badOut = await request(app).post('/api/v1/auth/logout').set('Origin', 'https://evil.example');
  expect(badOut.status).toBe(403);
  const ours = await request(app).post('/api/v1/auth/refresh').set('Origin', 'http://localhost:5173');
  expect(ours.status).toBe(401); // allowed through, then rejected only because there is no cookie
});
