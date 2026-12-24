// Sets a new password for one user. EMAIL=you@example.com NEW_PASSWORD=... node scripts/reset-admin-password.js
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
(async () => {
  const { EMAIL, NEW_PASSWORD } = process.env;
  if (!EMAIL || !NEW_PASSWORD || NEW_PASSWORD.length < 8) throw new Error('Set EMAIL and NEW_PASSWORD (min 8 chars)');
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
  const r = await mongoose.connection.db.collection('users').updateOne({ email: EMAIL.toLowerCase() }, { $set: { passwordHash: await bcrypt.hash(NEW_PASSWORD, 12) } });
  console.log(r.matchedCount ? 'password changed for ' + EMAIL : 'no user with that email');
  await mongoose.disconnect();
})().catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
