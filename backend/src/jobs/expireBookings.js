const logger = require('../utils/logger');
const { expireUnpaid } = require('../services/tourBookingService');

// Releases seats held by unpaid accepted bookings once their payment window closes.
function start(intervalMs = 10 * 60 * 1000) {
  const run = () => expireUnpaid().then((n) => n && logger.info(`Expired ${n} unpaid booking(s)`)).catch((e) => logger.error(e));
  run();
  const t = setInterval(run, intervalMs);
  t.unref();
  return t;
}
module.exports = { start };
