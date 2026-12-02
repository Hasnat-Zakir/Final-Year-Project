const ApiError = require('../utils/ApiError');
const slugify = require('../utils/slugify');
const { parsePagination, buildMeta } = require('../utils/pagination');

const isId = (v) => /^[a-f\d]{24}$/i.test(v);

// lat/lng <-> GeoJSON Point
const toPoint = (lat, lng) => ({ type: 'Point', coordinates: [lng, lat] });
const present = (doc) => {
  if (!doc) return doc;
  const c = doc.location?.coordinates;
  return c?.length === 2 ? { ...doc, lat: c[1], lng: c[0] } : doc;
};

/**
 * Generic CMS content service (SRP: business rules only; persistence is the repo's job).
 * config: { repo, label, nameField, defaultSort, listSelect, listPopulate, detailPopulate,
 *           buildFilter(query) -> mongo filter (may be async), searchable, beforeDelete(id) }
 */
function createContentService(config) {
  const { repo, label, nameField = 'name', defaultSort = '-createdAt', listSelect, listPopulate, detailPopulate,
    buildFilter = async () => ({}), beforeDelete } = config;

  async function uniqueSlug(base, exceptId) {
    const root = slugify(base) || 'item';
    let slug = root;
    for (let n = 2; await repo.slugExists(slug, exceptId); n += 1) slug = `${root}-${n}`;
    return slug;
  }

  function prepare(data) {
    const out = { ...data };
    if (out.lat !== undefined && out.lng !== undefined) out.location = toPoint(out.lat, out.lng);
    delete out.lat; delete out.lng;
    return out;
  }

  async function list(query, { staff = false } = {}) {
    const p = parsePagination(query, { defaultSort });
    const filter = await buildFilter(query);
    if (staff) { if (query.status) filter.status = query.status; } else filter.status = 'published';
    if (query.featured !== undefined) filter.featured = query.featured === true || query.featured === 'true';
    if (query.q) filter.$text = { $search: query.q };
    const { items, total } = await repo.list({ filter, ...p, select: staff ? undefined : listSelect, populate: listPopulate });
    return { items: items.map(present), meta: buildMeta(total, p) };
  }

  async function getBySlug(slug) {
    const doc = await repo.get({ slug, status: 'published' }, { populate: detailPopulate });
    if (!doc) throw ApiError.notFound(`${label} not found`);
    return present(doc);
  }

  async function getById(id) {
    const doc = await repo.getById(id);
    if (!doc) throw ApiError.notFound(`${label} not found`);
    return present(doc);
  }

  async function create(data) {
    const payload = prepare(data);
    payload.slug = await uniqueSlug(payload.slug || payload[nameField]);
    if (payload.status === 'published') payload.publishedAt = new Date();
    return present((await repo.create(payload)).toObject());
  }

  async function update(id, patch) {
    const payload = prepare(patch);
    if (payload.slug) payload.slug = await uniqueSlug(payload.slug, id);
    if (payload.status === 'published') payload.publishedAt = new Date();
    const doc = await repo.update(id, payload);
    if (!doc) throw ApiError.notFound(`${label} not found`);
    return present(doc.toObject());
  }

  const setPublished = (id, published) => update(id, { status: published ? 'published' : 'draft' });

  async function remove(id) {
    if (beforeDelete) await beforeDelete(id);
    if (!(await repo.remove(id))) throw ApiError.notFound(`${label} not found`);
  }

  return { list, getBySlug, getById, create, update, setPublished, remove };
}

// Resolve ?region=<slug|id> style filters to ObjectIds.
async function resolveRef(repo, value) {
  if (!value) return undefined;
  if (isId(value)) return value;
  const doc = await repo.get({ slug: value }, { select: '_id' });
  return doc ? doc._id : null; // null => matches nothing
}

module.exports = { createContentService, resolveRef, present };
