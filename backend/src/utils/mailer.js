const nodemailer = require('nodemailer');
const logger = require('./logger');

// Free SMTP only. Without SMTP config, mail is logged (dev) instead of sent.
async function sendMail({ to, subject, text }) {
  if (!process.env.SMTP_HOST) {
    if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') logger.info(`[mail:dev] to=${to} subject="${subject}" ${text}`);
    return;
  }
  const t = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT) || 587,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
  await t.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to, subject, text });
}
module.exports = { sendMail };
