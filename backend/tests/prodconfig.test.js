// The production safety checks in config/env.js, run in a separate process so nothing leaks into other tests.
const { spawnSync } = require('child_process');
const path = require('path');

const run = (extra) => spawnSync(process.execPath, ['-e', "require('./src/config/env.js')"], {
  cwd: path.join(__dirname, '..'), encoding: 'utf8',
  env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, NODE_ENV: 'production', MONGO_URI: 'mongodb+srv://u:p@cluster.example.net/db', CLIENT_URL: 'https://site.example.com', ...extra },
});
const good = { JWT_ACCESS_SECRET: 'q8Zk3vLw0RtYb7NmXc2HdFpAeJu5SgV1', JWT_REFRESH_SECRET: 'Bn4TxK9oWq1ZsEc6RyU8HjMfDa3PlGv0' };

test('accepts a safe production configuration', () => { expect(run(good).status).toBe(0); });
test('rejects example or short secrets', () => {
  const r = run({ JWT_ACCESS_SECRET: 'change_me_access', JWT_REFRESH_SECRET: good.JWT_REFRESH_SECRET });
  expect(r.status).not.toBe(0); expect(r.stderr).toContain('JWT_ACCESS_SECRET');
});
test('rejects identical access and refresh secrets', () => {
  const r = run({ JWT_ACCESS_SECRET: good.JWT_ACCESS_SECRET, JWT_REFRESH_SECRET: good.JWT_ACCESS_SECRET });
  expect(r.status).not.toBe(0); expect(r.stderr).toContain('must be different');
});
test('rejects localhost client url, http client url and local database', () => {
  expect(run({ ...good, CLIENT_URL: 'http://localhost:5173' }).status).not.toBe(0);
  expect(run({ ...good, CLIENT_URL: 'http://site.example.com' }).status).not.toBe(0);
  expect(run({ ...good, MONGO_URI: 'mongodb://127.0.0.1:27017/x' }).status).not.toBe(0);
});
