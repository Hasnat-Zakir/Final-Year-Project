const http = require('http');
const app = require('./app');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const logger = require('./utils/logger');

(async () => {
  await connectDB();
  await require('./services/roleService').ensureDefaultRoles();
  await require('./services/settingsService').ensureDefaults();
  const server = http.createServer(app);
  require('./sockets').init(server);
  require('./jobs/expireBookings').start();
  server.listen(env.port, () => logger.info(`API listening on :${env.port}`));
})().catch((e) => { logger.error(e); process.exit(1); });
