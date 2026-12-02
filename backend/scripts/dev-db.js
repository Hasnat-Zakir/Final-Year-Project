// Local development database with zero installation: runs a real MongoDB (the same binary the tests use)
// on 127.0.0.1:27017 and keeps its data in backend/.devdb between runs. Stop with Ctrl+C.
const path = require('path');
const fs = require('fs');
const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
  const dbPath = path.join(__dirname, '..', '.devdb');
  fs.mkdirSync(dbPath, { recursive: true });
  const mongod = await MongoMemoryServer.create({ instance: { port: 27017, ip: '127.0.0.1', dbPath, storageEngine: 'wiredTiger' } });
  console.log(`MongoDB running at ${mongod.getUri()} (data in ${dbPath}). Press Ctrl+C to stop.`);
  const stop = async () => { await mongod.stop(); process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
})().catch((e) => { console.error(e); process.exit(1); });
