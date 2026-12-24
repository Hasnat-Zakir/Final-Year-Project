// Private files stored inside MongoDB (GridFS): round trip, delete, unknown keys and path-traversal attempts.
process.env.NODE_ENV = 'test';
process.env.PRIVATE_STORAGE = 'gridfs';
const fs = require('fs'); const os = require('os'); const path = require('path');
process.env.PRIVATE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-private-legacy-'));
const { startDb, stopDb } = require('./helpers');
const storage = require('../src/storage/privateStorage');

const read = (s) => new Promise((res, rej) => { const c = []; s.on('data', (d) => c.push(d)); s.on('end', () => res(Buffer.concat(c))); s.on('error', rej); });

beforeAll(startDb); afterAll(stopDb);

test('saves into MongoDB, reads back the same bytes, then deletes', async () => {
  const data = Buffer.from('%PDF-1.4 receipt');
  const key = await storage.save(data, '.pdf');
  expect(key).toMatch(/^[0-9a-f]{32}\.pdf$/);
  expect(fs.readdirSync(process.env.PRIVATE_DIR)).toHaveLength(0); // nothing written to disk
  expect(await storage.exists(key)).toBe(true);
  expect((await read(await storage.stream(key))).equals(data)).toBe(true);
  await storage.remove(key);
  expect(await storage.exists(key)).toBe(false);
});

test('unknown keys and path-traversal keys are not found', async () => {
  expect(await storage.exists('nope.pdf')).toBe(false);
  expect(await storage.exists('../../etc/passwd')).toBe(false);
});

test('files saved earlier in the local folder stay readable', async () => {
  fs.writeFileSync(path.join(process.env.PRIVATE_DIR, 'old.pdf'), 'legacy');
  expect(await storage.exists('old.pdf')).toBe(true);
  expect((await read(await storage.stream('old.pdf'))).toString()).toBe('legacy');
});
