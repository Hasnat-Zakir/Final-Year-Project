// Usage: SUPERADMIN_EMAIL=you@example.com SUPERADMIN_PASSWORD=... node scripts/seed-admin.js
require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const roleSvc = require('../src/services/roleService');
const users = require('../src/repositories/userRepository');
const roles = require('../src/repositories/roleRepository');

(async () => {
  const { SUPERADMIN_EMAIL: email, SUPERADMIN_PASSWORD: pw } = process.env;
  if (!email || !pw || pw.length < 8) throw new Error('Set SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD (min 8 chars)');
  await connectDB();
  await roleSvc.ensureDefaultRoles();
  if (await users.findByEmail(email)) console.log('Super admin already exists');
  else {
    const role = await roles.findByName('super_admin');
    await users.create({ name: 'Super Admin', email, passwordHash: await bcrypt.hash(pw, 12), role: role._id });
    console.log('Super admin created:', email);
  }
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
