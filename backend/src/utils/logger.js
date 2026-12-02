const { createLogger, format, transports } = require('winston');

module.exports = createLogger({
  level: process.env.NODE_ENV === 'test' ? 'error' : 'info',
  format: format.combine(format.timestamp(), format.errors({ stack: true }), format.json()),
  transports: [new transports.Console()],
});
