const http = require('http');
const mongoose = require('mongoose');
const app = require('./app');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const logger = require('./utils/logger');

(async () => {
  await connectDB();
  await require('./services/roleService').ensureDefaultRoles();
  await require('./services/settingsService').ensureDefaults();
  if (env.nodeEnv === 'production' && !(env.storageDriver === 'cloudinary' && process.env.CLOUDINARY_URL)) logger.warn('Public uploads are stored on the local disk, which is erased on free hosting. Set STORAGE_DRIVER=cloudinary and CLOUDINARY_URL.');
  if (env.nodeEnv === 'production' && !process.env.SMTP_HOST) logger.warn('SMTP is not configured: password-reset e-mails are disabled.');
  const server = http.createServer(app);
  const io = require('./sockets').init(server);
  const expiryJob = require('./jobs/expireBookings').start();
  server.listen(env.port, () => logger.info(`API listening on :${env.port} (${env.nodeEnv})`));

  // Graceful shutdown: stop taking new requests, let running ones finish, then close sockets and the database.
  let closing = false;
  const shutdown = (signal) => {
    if (closing) return;
    closing = true;
    logger.info(`${signal} received, shutting down`);
    const force = setTimeout(() => { logger.error('Forced exit after 10s'); process.exit(1); }, 10000);
    force.unref();
    clearInterval(expiryJob);
    io.close(() => server.close(async () => {
      try { await mongoose.disconnect(); } catch { /* already closed */ }
      logger.info('Shutdown complete');
      process.exit(0);
    }));
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
})().catch((e) => { logger.error(e); process.exit(1); });

// A promise nobody handled is logged but does not take the whole API down; a truly unexpected crash exits so the host restarts it.
process.on('unhandledRejection', (e) => logger.error(`Unhandled rejection: ${e?.stack || e}`));
process.on('uncaughtException', (e) => { logger.error(`Uncaught exception: ${e?.stack || e}`); process.exit(1); });
