const NodeCache = require('node-cache');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { destinations } = require('../repositories/contentRepositories');

const cache = new NodeCache({ stdTTL: 1800, maxKeys: 1000 });

// WMO weather interpretation codes used by Open-Meteo.
const WMO = [
  [[0], 'Clear sky', '☀️'], [[1], 'Mainly clear', '🌤️'], [[2], 'Partly cloudy', '⛅'], [[3], 'Overcast', '☁️'], [[45, 48], 'Fog', '🌫️'],
  [[51, 53, 55], 'Drizzle', '🌦️'], [[56, 57], 'Freezing drizzle', '🌧️'], [[61, 63, 65], 'Rain', '🌧️'], [[66, 67], 'Freezing rain', '🌧️'],
  [[71, 73, 75, 77], 'Snow', '🌨️'], [[80, 81, 82], 'Rain showers', '🌦️'], [[85, 86], 'Snow showers', '🌨️'], [[95], 'Thunderstorm', '⛈️'], [[96, 99], 'Thunderstorm with hail', '⛈️'],
];
const describe = (code) => { const m = WMO.find(([codes]) => codes.includes(code)); return { text: m ? m[1] : 'Unknown', icon: m ? m[2] : '❔' }; };

// Free forecast from Open-Meteo (no API key). Cached 30 minutes per ~1 km cell.
async function forecast({ lat, lng }) {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const url = `${env.weatherUrl}/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m`
    + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&forecast_days=7';
  let res;
  try { res = await fetch(url, { signal: AbortSignal.timeout(8000) }); } catch { throw ApiError.badGateway('Weather service did not respond. Try again shortly.'); }
  const b = await res.json().catch(() => null);
  if (!res.ok || !b?.daily?.time) throw ApiError.badGateway('Weather service returned an error');
  const out = {
    source: 'Open-Meteo', elevationM: b.elevation, timezone: b.timezone,
    current: b.current && { temperatureC: b.current.temperature_2m, windKmh: b.current.wind_speed_10m, humidity: b.current.relative_humidity_2m, ...describe(b.current.weather_code) },
    daily: b.daily.time.map((date, i) => ({
      date, minC: b.daily.temperature_2m_min[i], maxC: b.daily.temperature_2m_max[i], precipitationMm: b.daily.precipitation_sum[i], ...describe(b.daily.weather_code[i]),
    })),
  };
  cache.set(key, out);
  return out;
}

async function forDestination(slug) {
  const d = await destinations.get({ slug, status: 'published' }, { select: 'name location' });
  if (!d) throw ApiError.notFound('Destination not found');
  const [lng, lat] = d.location.coordinates;
  return { place: d.name, lat, lng, ...(await forecast({ lat, lng })) };
}

module.exports = { forecast, forDestination, describe };
