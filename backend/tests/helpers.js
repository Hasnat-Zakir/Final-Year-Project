process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test_access';
process.env.JWT_REFRESH_SECRET = 'test_refresh';
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const bcrypt = require('bcryptjs');

let mongod;
exports.startDb = async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await mongoose.syncIndexes?.();
  await require('../src/services/roleService').ensureDefaultRoles();
};
exports.stopDb = async () => { await mongoose.disconnect(); await mongod.stop(); };
exports.clearUsers = () => require('../src/models/User').deleteMany({});

exports.createUser = async (roleName, email = `${roleName}@t.com`, password = 'Passw0rd1') => {
  const role = await require('../src/models/Role').findOne({ name: roleName });
  return require('../src/models/User').create({ name: roleName, email, passwordHash: await bcrypt.hash(password, 4), role: role._id });
};
exports.login = async (request, app, email, password = 'Passw0rd1') => {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  return { token: res.body.data?.accessToken, cookie: res.headers['set-cookie'], res };
};
