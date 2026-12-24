const nodemailer = require('nodemailer');
const logger = require('./logger');

// Free SMTP only (for example a Gmail address with an app password). Returns true only when the mail was really handed to the SMTP server.
// Without SMTP config nothing is sent: in development the mail is printed to the log, in production a warning is logged.
const isConfigured = () => !!process.env.SMTP_HOST;

async function sendMail({ to, subject, text }) {
  if (!isConfigured()) {
    if (process.env.NODE_ENV === 'production') logger.warn(`[mail] NOT SENT (SMTP is not configured): subject="${subject}"`);
    else if (process.env.NODE_ENV !== 'test') logger.info(`[mail:dev] to=${to} subject="${subject}" ${text}`);
    return false;
  }
  const t = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT) || 587,
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
  await t.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to, subject, text });
  return true;
}
module.exports = { sendMail, isConfigured };
