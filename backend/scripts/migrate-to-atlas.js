// Copies every collection (documents + indexes) from the local database to MongoDB Atlas.
// ATLAS_URI="mongodb+srv://user:pass@host/gb_tourism" node scripts/migrate-to-atlas.js
const { MongoClient } = require('mongodb');
const SRC = process.env.SRC_URI || 'mongodb://127.0.0.1:27017/gb_tourism';
const DST = process.env.ATLAS_URI;
if (!DST) { console.error('Set ATLAS_URI'); process.exit(1); }
(async () => {
  const a = await MongoClient.connect(SRC); const b = await MongoClient.connect(DST, { serverSelectionTimeoutMS: 20000 });
  const s = a.db('gb_tourism'), d = b.db('gb_tourism');
  await d.command({ ping: 1 }); console.log('Atlas connection OK');
  for (const { name } of await s.listCollections({}, { nameOnly: true }).toArray()) {
    if (name.startsWith('system.')) continue;
    const docs = await s.collection(name).find().toArray();
    const t = d.collection(name);
    await t.deleteMany({});
    if (docs.length) await t.insertMany(docs, { ordered: false });
    for (const ix of await s.collection(name).indexes()) {
      if (ix.name === '_id_') continue;
      const { key, v, ns, ...opts } = ix;
      try { await t.createIndex(key, opts); } catch (e) { console.log('  index skipped', name, ix.name, e.message.slice(0, 60)); }
    }
    console.log(name.padEnd(28), s.collection(name).estimatedDocumentCount ? docs.length : docs.length, '->', await t.countDocuments());
  }
  await a.close(); await b.close();
})().catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
