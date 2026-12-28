const dns = require('dns').promises;

// Catches addresses that can never receive mail, without sending anything:
//  - reserved/fake domains (.invalid, .test, .localhost ...)
//  - common typos such as gmial.com (we suggest the right one)
//  - domains with no mail server at all (DNS lookup). If DNS itself is down or slow we let the address through.
const TYPOS = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.cm': 'gmail.com', 'gmail.om': 'gmail.com',
  'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com',
};
const RESERVED = /\.(invalid|test|example|localhost|local|internal)$/i;
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error('timeout'), { code: 'ETIMEOUT' })), ms))]);

async function hasMailServer(domain) {
  try {
    const mx = await withTimeout(dns.resolveMx(domain), 3000);
    if (mx.length) return true;
  } catch (e) {
    if (!['ENOTFOUND', 'ENODATA'].includes(e.code)) return true; // timeout or resolver trouble: do not block a real person
  }
  try { return (await withTimeout(dns.resolve4(domain), 3000)).length > 0; } // RFC: a plain A record also receives mail
  catch (e) { return !['ENOTFOUND', 'ENODATA'].includes(e.code); }
}

async function checkEmail(email) {
  const domain = String(email).split('@')[1]?.toLowerCase();
  if (!domain || !domain.includes('.')) return { ok: false, message: 'Wrong email address. Please check it and try again.' };
  if (TYPOS[domain]) return { ok: false, message: `Wrong email address. Did you mean ${email.split('@')[0]}@${TYPOS[domain]}?`, suggestion: `${email.split('@')[0]}@${TYPOS[domain]}` };
  if (RESERVED.test(domain)) return { ok: false, message: 'Wrong email address. This domain cannot receive email.' };
  if (process.env.NODE_ENV !== 'test' && !(await hasMailServer(domain))) return { ok: false, message: `Wrong email address. "${domain}" does not exist or cannot receive email.` };
  return { ok: true };
}
module.exports = { checkEmail };
