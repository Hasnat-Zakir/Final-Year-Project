const mongoose = require('mongoose');
const env = require('./env');
const logger = require('../utils/logger');

async function connectDB(uri = env.mongoUri) {
  mongoose.set('strictQuery', true);
  // Fail fast with a clear message (e.g. Atlas IP not allowed) instead of hanging for a long time.
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  logger.info('MongoDB connected');
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected (the driver will try to reconnect)'));
  mongoose.connection.on('reconnected', () => logger.info('MongoDB reconnected'));
  mongoose.connection.on('error', (e) => logger.error(`MongoDB error: ${e.message}`));
}

const isConnected = () => mongoose.connection.readyState === 1;

module.exports = { connectDB, isConnected };
