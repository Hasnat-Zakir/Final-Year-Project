require('dotenv').config();

const required = ['MONGO_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    accessExpires: process.env.JWT_ACCESS_EXPIRES || '15m',
    refreshExpires: process.env.JWT_REFRESH_EXPIRES || '7d',
  },
  // Number of reverse proxies in front of the API (Hostinger/nginx = 1) so rate limiting sees real client IPs. 0 = none.
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  storageDriver: process.env.STORAGE_DRIVER || 'local',
  weatherUrl: (process.env.OPEN_METEO_URL || 'https://api.open-meteo.com').replace(/\/+$/, ''),
  osrmUrl: (process.env.OSRM_URL || 'https://router.project-osrm.org').replace(/\/+$/, ''),
};

if (env.nodeEnv !== 'test') {
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length) throw new Error(`Missing env vars: ${missing.join(', ')}`);
}

module.exports = env;
