require('dotenv').config();

const required = ['MONGO_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI,
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim().replace(/\/+$/, ''), // used in e-mail links
  // Public address of the website, used for canonical links, the sitemap and Open Graph. Defaults to the first CLIENT_URL.
  siteUrl: (process.env.SITE_URL || process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim().replace(/\/+$/, ''),
  // CLIENT_URL may list several websites separated by commas (e.g. the main domain and a www / preview domain).
  clientOrigins: (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean),
  // Set COOKIE_SAMESITE=none when the frontend and backend are on different sites (needs HTTPS); otherwise leave strict.
  cookieSameSite: ['strict', 'lax', 'none'].includes(process.env.COOKIE_SAMESITE) ? process.env.COOKIE_SAMESITE : 'strict',
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    accessExpires: process.env.JWT_ACCESS_EXPIRES || '15m',
    refreshExpires: process.env.JWT_REFRESH_EXPIRES || '7d',
  },
  // Number of reverse proxies in front of the API (Hostinger/nginx = 1) so rate limiting sees real client IPs. 0 = none.
  trustProxy: process.env.TRUST_PROXY !== undefined ? Number(process.env.TRUST_PROXY) || 0 : (process.env.RENDER ? 1 : 0), // Render always sits behind one proxy
  storageDriver: process.env.STORAGE_DRIVER || 'local',
  weatherUrl: (process.env.OPEN_METEO_URL || 'https://api.open-meteo.com').replace(/\/+$/, ''),
  osrmUrl: (process.env.OSRM_URL || 'https://router.project-osrm.org').replace(/\/+$/, ''),
};

if (env.nodeEnv !== 'test') {
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length) throw new Error(`Missing env vars: ${missing.join(', ')}`);
}

// In production, refuse to start with weak, example or shared secrets, or settings that cannot work.
if (env.nodeEnv === 'production') {
  const weak = (s) => !s || s.length < 32 || /change_?me|example|secret|password|test|12345/i.test(s);
  const problems = [];
  if (weak(env.jwt.accessSecret)) problems.push('JWT_ACCESS_SECRET is missing, shorter than 32 characters, or looks like an example value');
  if (weak(env.jwt.refreshSecret)) problems.push('JWT_REFRESH_SECRET is missing, shorter than 32 characters, or looks like an example value');
  if (env.jwt.accessSecret && env.jwt.accessSecret === env.jwt.refreshSecret) problems.push('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different');
  if (env.clientOrigins.some((o) => /localhost|127\.0\.0\.1/.test(o))) problems.push('CLIENT_URL must be your real website address in production, not localhost');
  if (env.clientOrigins.some((o) => !o.startsWith('https://'))) problems.push('CLIENT_URL must use https:// in production');
  if (/^mongodb:\/\/(127\.0\.0\.1|localhost)/.test(env.mongoUri || '')) problems.push('MONGO_URI points to a local database; use your Atlas connection string');
  if (problems.length) throw new Error('Unsafe production configuration:\n - ' + problems.join('\n - '));
}

module.exports = env;
