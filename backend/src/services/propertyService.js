const { properties: repo, rooms, bookings } = require('../repositories/accommodationRepositories');
const contentRepos = require('../repositories/contentRepositories');
const { resolveRef } = require('./contentService');
const ApiError = require('../utils/ApiError');
const slugify = require('../utils/slugify');
const { parsePagination, buildMeta } = require('../utils/pagination');

const present = (d) => {
  const o = d.toObject ? d.toObject() : d;
  const c = o.location?.coordinates;
  return c?.length === 2 ? { ...o, lat: c[1], lng: c[0] } : o;
};

async function uniqueSlug(base, exceptId) {
  const root = slugify(base) || 'property';
  let slug = root;
  for (let n = 2; await repo.slugExists(slug, exceptId); n += 1) slug = `${root}-${n}`;
  return slug;
}

const toPoint = ({ lat, lng, ...rest }) => (lat !== undefined ? { ...rest, location: { type: 'Point', coordinates: [lng, lat] } } : rest);

async function buildFilter(q) {
  const f = {};
  if (q.type) f.type = q.type;
  if (q.region) f.region = await resolveRef(contentRepos.regions, q.region);
  if (q.q) f.$text = { $search: q.q };
  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    f.priceFrom = {};
    if (q.minPrice !== undefined) f.priceFrom.$gte = Number(q.minPrice);
    if (q.maxPrice !== undefined) f.priceFrom.$lte = Number(q.maxPrice);
  }
  if (q.facilities) f.facilities = { $all: String(q.facilities).split(',').filter(Boolean) };
  return f;
}

// ---- public ----
async function listPublic(query) {
  const p = parsePagination(query, { defaultSort: '-rating.avg' });
  const filter = { ...(await buildFilter(query)), status: 'published', verification: 'approved' };
  const { items, total } = await repo.list({ filter, ...p });
  return { items: items.map(present), meta: buildMeta(total, p) };
}

async function getPublic(slug) {
  const prop = await repo.findPublicBySlug(slug);
  if (!prop) throw ApiError.notFound('Property not found');
  return { ...present(prop), rooms: await rooms.byProperty(prop._id, { activeOnly: true }) };
}

// ---- owner ----
async function ownedOrThrow(user, id) {
  const prop = await repo.findById(id);
  if (!prop) throw ApiError.notFound('Property not found');
  if (String(prop.owner) !== String(user._id)) throw ApiError.forbidden('This is not your property');
  return prop;
}

async function listOwn(user, query) {
  const p = parsePagination(query);
  const { items, total } = await repo.list({ filter: { owner: user._id }, ...p });
  return { items: items.map(present), meta: buildMeta(total, p) };
}

async function getOwn(user, id) {
  const prop = await ownedOrThrow(user, id);
  return { ...present(prop), rooms: await rooms.byProperty(prop._id) };
}

async function create(user, data) {
  const payload = toPoint(data);
  payload.slug = await uniqueSlug(payload.name);
  const created = present(await repo.create({ ...payload, owner: user._id }));
  require('./notificationService').notifyStaff('property:moderate', { type: 'property_pending', title: 'New property to verify', message: payload.name, link: '/admin/properties' });
  return created;
}

async function update(user, id, patch) {
  const prop = await ownedOrThrow(user, id);
  const payload = toPoint(patch);
  if (payload.name && payload.name !== prop.name) payload.slug = await uniqueSlug(payload.name, id);
  // Editing a rejected listing resubmits it for review.
  if (prop.verification === 'rejected') Object.assign(payload, { verification: 'pending', rejectionReason: '' });
  return present(await repo.update(id, payload));
}

const setStatus = (user, id, published) => update(user, id, { status: published ? 'published' : 'draft' });

async function remove(user, id) {
  const prop = await ownedOrThrow(user, id);
  if (await bookings.hasActive(prop._id)) throw ApiError.conflict('Property has upcoming bookings. Cancel or complete them first.');
  await rooms.removeByProperty(prop._id);
  await repo.remove(id);
}

// ---- moderation (property:moderate) ----
async function listAll(query) {
  const p = parsePagination(query);
  const filter = { ...(await buildFilter(query)) };
  if (query.verification) filter.verification = query.verification;
  const { items, total } = await repo.list({ filter, ...p, populate: [{ path: 'region', select: 'name slug' }, { path: 'owner', select: 'name email' }] });
  return { items: items.map(present), meta: buildMeta(total, p) };
}

async function verify(id, { verification, reason = '' }) {
  if (verification === 'rejected' && !reason.trim()) throw ApiError.badRequest('A reason is required when rejecting');
  const prop = await repo.update(id, { verification, rejectionReason: verification === 'rejected' ? reason : '' });
  if (!prop) throw ApiError.notFound('Property not found');
  return present(prop);
}

async function adminRemove(id) {
  const prop = await repo.findById(id);
  if (!prop) throw ApiError.notFound('Property not found');
  if (await bookings.hasActive(prop._id)) throw ApiError.conflict('Property has upcoming bookings.');
  await rooms.removeByProperty(prop._id);
  await repo.remove(id);
}

module.exports = { listPublic, getPublic, listOwn, getOwn, create, update, setStatus, remove, listAll, verify, adminRemove, ownedOrThrow };
