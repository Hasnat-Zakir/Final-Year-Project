const NodeCache = require('node-cache');
const Destination = require('../models/Destination');
const Property = require('../models/Property');
const MapPlace = require('../models/MapPlace');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const routeCache = new NodeCache({ stdTTL: 3600, maxKeys: 500 });
const PUBLIC = { destination: { status: 'published' }, property: { status: 'published', verification: 'approved' }, place: { status: 'published' } };
const MODELS = { destination: Destination, property: Property, place: MapPlace };
const URLS = { destination: (d) => `/destinations/${d.slug}`, property: (d) => `/stay/${d.slug}`, place: (d) => `/places/${d.slug}` };

const toPoint = (doc, type) => ({
  type, id: doc._id, name: doc.name, slug: doc.slug, lat: doc.location.coordinates[1], lng: doc.location.coordinates[0],
  image: doc.images?.[0] || null, subtitle: type === 'destination' ? doc.category : type === 'place' ? doc.kind : doc.type, region: doc.region || null,
  summary: doc.summary || '', url: URLS[type](doc),
});
const SELECT = 'name slug location images category type kind region summary';

// All public points of interest for the map. Only published/approved records are exposed.
async function points({ types, region }) {
  const out = await Promise.all(types.map(async (type) => {
    const filter = { ...PUBLIC[type], ...(region && { region }) };
    return (await MODELS[type].find(filter).select(SELECT).limit(500).lean()).map((d) => toPoint(d, type));
  }));
  return out.flat();
}

// Places near a coordinate, nearest first (uses the 2dsphere indexes).
async function nearby({ lat, lng, radiusKm, types, limit }) {
  const geo = { $near: { $geometry: { type: 'Point', coordinates: [lng, lat] }, $maxDistance: radiusKm * 1000 } };
  const out = await Promise.all(types.map(async (type) => (
    await MODELS[type].find({ ...PUBLIC[type], location: geo }).select(SELECT).limit(limit).lean()
  ).map((d) => toPoint(d, type))));
  const dist = (p) => haversineKm(lat, lng, p.lat, p.lng);
  return out.flat().map((p) => ({ ...p, distanceKm: Math.round(dist(p) * 10) / 10 })).sort((a, b) => a.distanceKm - b.distanceKm).slice(0, limit);
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const r = (x) => (x * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

// Driving route via OSRM (open-source routing; the public demo server is free but best-effort, so OSRM_URL is configurable).
async function route(waypoints) {
  const coords = waypoints.map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(';');
  const cached = routeCache.get(coords);
  if (cached) return cached;
  let res;
  try {
    res = await fetch(`${env.osrmUrl}/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=false`, { signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'gb-tourism-fyp' } });
  } catch { throw ApiError.badGateway('Routing service did not respond. Try again shortly.'); }
  const body = await res.json().catch(() => null);
  if (body?.code === 'NoRoute') throw ApiError.badRequest('No driving route found between these points');
  if (!res.ok || body?.code !== 'Ok' || !body.routes?.[0]) throw ApiError.badGateway('Routing service returned an error');
  const r = body.routes[0];
  const result = {
    distanceKm: Math.round(r.distance / 100) / 10, durationMin: Math.round(r.duration / 60),
    geometry: r.geometry, legs: r.legs.map((l) => ({ distanceKm: Math.round(l.distance / 100) / 10, durationMin: Math.round(l.duration / 60) })),
  };
  routeCache.set(coords, result);
  return result;
}

module.exports = { points, nearby, route, haversineKm };
