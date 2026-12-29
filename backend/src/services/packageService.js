const repos = require('../repositories/agencyRepositories');
const { packages: repo, agencies } = repos;
const contentRepos = require('../repositories/contentRepositories');
const { getOwned } = require('./agencyService');
const ApiError = require('../utils/ApiError');
const slugify = require('../utils/slugify');
const { parseDay, today, nightsBetween } = require('../utils/dates');
const { parsePagination, buildMeta } = require('../utils/pagination');

async function uniqueSlug(base, exceptId) {
  const root = slugify(base) || 'package';
  let slug = root;
  for (let n = 2; await repo.slugExists(slug, exceptId); n += 1) slug = `${root}-${n}`;
  return slug;
}

function dates({ departureDate, returnDate }) {
  const dep = parseDay(departureDate);
  const ret = parseDay(returnDate);
  if (!dep || !ret) throw ApiError.badRequest('Dates must be valid, in YYYY-MM-DD format');
  if (ret < dep) throw ApiError.badRequest('Return date cannot be before departure');
  return { departureDate: dep, returnDate: ret, durationDays: nightsBetween(dep, ret) + 1 };
}

const withDays = (list = []) => list.map((it, i) => ({ ...it, day: i + 1 }));

async function checkDestinations(ids) {
  if (!ids?.length) return;
  const n = await contentRepos.destinations.count({ _id: { $in: ids } });
  if (n !== new Set(ids).size) throw ApiError.badRequest('One or more destinations do not exist');
}

// ---- public ----
async function listPublic(query) {
  const p = parsePagination(query, { defaultSort: 'departureDate' });
  const filter = { status: 'published', agency: { $in: await agencies.approvedIds() }, departureDate: { $gte: today() } };
  if (query.q) filter.$text = { $search: query.q };
  if (query.destination) {
    const d = await contentRepos.destinations.get({ slug: query.destination }, { select: '_id' });
    filter.destinations = d ? d._id : null;
  }
  if (query.agency) filter.agency = (await agencies.idBySlug(query.agency)) || null;
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.price = {};
    if (query.minPrice !== undefined) filter.price.$gte = Number(query.minPrice);
    if (query.maxPrice !== undefined) filter.price.$lte = Number(query.maxPrice);
  }
  if (query.from) filter.departureDate.$gte = new Date(Math.max(parseDay(query.from) || 0, today()));
  if (query.to && parseDay(query.to)) filter.departureDate.$lte = parseDay(query.to);
  const { items, total } = await repo.list({ filter, ...p });
  return { items, meta: buildMeta(total, p) };
}

async function getPublic(slug) {
  const pkg = await repo.findPublicBySlug(slug, await agencies.approvedIds());
  if (!pkg) throw ApiError.notFound('Package not found');
  return pkg;
}

// ---- agency owner ----
async function owned(user, id) {
  const agency = await getOwned(user);
  const pkg = await repo.findOwned(id, agency._id);
  if (!pkg) throw ApiError.notFound('Package not found');
  return { agency, pkg };
}

async function listOwn(user, query) {
  const agency = await getOwned(user);
  const p = parsePagination(query, { defaultSort: '-departureDate' });
  const { items, total } = await repo.list({ filter: { agency: agency._id }, ...p, select: '-description -itinerary', populate: [] });
  return { items, meta: buildMeta(total, p) };
}
const getOwn = async (user, id) => (await owned(user, id)).pkg;

async function create(user, data) {
  const agency = await getOwned(user);
  await checkDestinations(data.destinations);
  const d = dates(data);
  if (d.departureDate < today()) throw ApiError.badRequest('Departure date cannot be in the past');
  return repo.create({ ...data, ...d, itinerary: withDays(data.itinerary), agency: agency._id, slug: await uniqueSlug(data.title), availableSeats: data.maxCapacity, status: 'draft' });
}

const update = async (user, id, patch) => applyUpdate((await owned(user, id)).pkg, id, patch);

async function applyUpdate(pkg, id, patch) {
  const booked = pkg.maxCapacity - pkg.availableSeats;
  const payload = { ...patch };
  delete payload.maxCapacity;
  if (patch.destinations) await checkDestinations(patch.destinations);
  if (patch.itinerary) payload.itinerary = withDays(patch.itinerary);
  if (patch.title && patch.title !== pkg.title) payload.slug = await uniqueSlug(patch.title, id);
  if (patch.departureDate || patch.returnDate) {
    const d = dates({
      departureDate: patch.departureDate || pkg.departureDate.toISOString().slice(0, 10),
      returnDate: patch.returnDate || pkg.returnDate.toISOString().slice(0, 10),
    });
    if (booked > 0 && (+d.departureDate !== +pkg.departureDate || +d.returnDate !== +pkg.returnDate)) {
      throw ApiError.conflict('This package already has booked seats; its dates can no longer be changed.');
    }
    if (d.departureDate < today() && +d.departureDate !== +pkg.departureDate) throw ApiError.badRequest('Departure date cannot be in the past');
    Object.assign(payload, d);
  }
  let updated = await repo.update(id, payload);
  if (patch.maxCapacity !== undefined && patch.maxCapacity !== pkg.maxCapacity) {
    updated = await repo.changeCapacity(id, pkg.maxCapacity, patch.maxCapacity);
    if (!updated) throw ApiError.conflict(`${booked} seats are already booked; capacity cannot go below that.`);
  }
  return updated;
}

async function setPublished(user, id, published) {
  const { agency, pkg } = await owned(user, id);
  if (published) {
    if (agency.verification !== 'approved') throw ApiError.forbidden('Your agency must be verified by an administrator before packages can be published');
    if (pkg.departureDate < today()) throw ApiError.badRequest('Departure date has passed');
  }
  return repo.update(id, { status: published ? 'published' : 'draft' });
}

async function remove(user, id) {
  const { pkg } = await owned(user, id);
  if (pkg.availableSeats !== pkg.maxCapacity) throw ApiError.conflict('Package has booked seats. Unpublish it instead.');
  await repo.remove(id);
}

// ---- admin moderation ----
async function listManage(query) {
  const p = parsePagination(query, { defaultSort: '-createdAt' });
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.q) filter.title = { $regex: String(query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  const { items, total } = await repo.list({ filter, ...p, select: '-description -itinerary', populate: [{ path: 'agency', select: 'name slug verification' }] });
  return { items, meta: buildMeta(total, p) };
}

async function adminSetStatus(id, status) {
  const pkg = await repo.findById(id);
  if (!pkg) throw ApiError.notFound('Package not found');
  if (status === 'published') {
    const agency = await agencies.findById(pkg.agency);
    if (!agency || agency.verification !== 'approved') throw ApiError.badRequest('The agency is not verified, so this package cannot be published');
    if (pkg.departureDate < today()) throw ApiError.badRequest('Departure date has passed');
  }
  return repo.update(id, { status });
}

async function adminGet(id) {
  const pkg = await repo.findById(id);
  if (!pkg) throw ApiError.notFound('Package not found');
  return pkg;
}

async function adminUpdate(id, patch) {
  return applyUpdate(await adminGet(id), id, patch);
}

async function adminRemove(id) {
  const pkg = await repo.findById(id);
  if (!pkg) throw ApiError.notFound('Package not found');
  if (pkg.availableSeats !== pkg.maxCapacity) throw ApiError.conflict('This package has booked seats. Unpublish it instead of deleting.');
  await repo.remove(id);
}

module.exports = { adminGet, adminUpdate, listManage, adminSetStatus, adminRemove, listPublic, getPublic, listOwn, getOwn, create, update, setPublished, remove };
