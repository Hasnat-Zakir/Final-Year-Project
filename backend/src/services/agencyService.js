const agencyRepos = require('../repositories/agencyRepositories');
const { agencies: repo } = agencyRepos;
const contentRepos = require('../repositories/contentRepositories');
const { resolveRef } = require('./contentService');
const privateStorage = require('../storage/privateStorage');
const { validateDocument } = require('../utils/documentUpload');
const ApiError = require('../utils/ApiError');
const slugify = require('../utils/slugify');
const { parsePagination, buildMeta } = require('../utils/pagination');

const MAX_DOCS = 10;

async function uniqueSlug(base, exceptId) {
  const root = slugify(base) || 'agency';
  let slug = root;
  for (let n = 2; await repo.slugExists(slug, exceptId); n += 1) slug = `${root}-${n}`;
  return slug;
}

// Documents never leave the server as keys; clients only get id/name/type/size.
const safe = (a) => {
  const o = a.toObject ? a.toObject() : { ...a };
  if (o.documents) o.documents = o.documents.map(({ _id, name, mimeType, size, uploadedAt }) => ({ _id, name, mimeType, size, uploadedAt }));
  return o;
};

async function getOwned(user) {
  const a = await repo.findByOwner(user._id);
  if (!a) throw ApiError.notFound('Create your agency profile first');
  return a;
}

async function create(user, data) {
  if (await repo.findByOwner(user._id)) throw ApiError.conflict('You already have an agency profile');
  const created = safe(await repo.create({ ...data, owner: user._id, slug: await uniqueSlug(data.name) }));
  require('./notificationService').notifyStaff('agency:moderate', { type: 'agency_pending', title: 'New agency to verify', message: data.name, link: '/admin/agencies' });
  return created;
}

async function getMine(user) { return safe(await getOwned(user)); }

async function updateMine(user, patch) {
  const a = await getOwned(user);
  const payload = { ...patch };
  if (payload.name && payload.name !== a.name) payload.slug = await uniqueSlug(payload.name, a._id);
  if (a.verification === 'rejected') Object.assign(payload, { verification: 'pending', rejectionReason: '' }); // resubmit
  return safe(await repo.update(a._id, payload));
}

async function addDocument(user, file, name) {
  const a = await getOwned(user);
  if (!file) throw ApiError.badRequest('No file uploaded');
  if (a.documents.length >= MAX_DOCS) throw ApiError.badRequest(`At most ${MAX_DOCS} documents`);
  const { data, ext, mimeType } = await validateDocument(file.buffer);
  const key = await privateStorage.save(data, ext);
  a.documents.push({ name: (name || file.originalname).slice(0, 80), key, mimeType, size: data.length });
  await a.save();
  return safe(a);
}

async function removeDocument(user, docId) {
  const a = await getOwned(user);
  const doc = a.documents.id(docId);
  if (!doc) throw ApiError.notFound('Document not found');
  await privateStorage.remove(doc.key);
  doc.deleteOne();
  await a.save();
  return safe(a);
}

// Returns { stream, mimeType, name } for the owner or a moderator (authorisation is decided by the route).
async function openDocument(agencyId, docId) {
  const a = await repo.findById(agencyId);
  const doc = a?.documents.id(docId);
  if (!doc || !(await privateStorage.exists(doc.key))) throw ApiError.notFound('Document not found');
  return { stream: await privateStorage.stream(doc.key), mimeType: doc.mimeType, name: doc.name };
}
const openOwnDocument = async (user, docId) => openDocument((await getOwned(user))._id, docId);

// ---- public ----
async function listPublic(query) {
  const p = parsePagination(query, { defaultSort: '-rating.avg' });
  const filter = { verification: 'approved' };
  if (query.q) filter.$text = { $search: query.q };
  if (query.service) filter.services = query.service;
  if (query.region) filter.region = await resolveRef(contentRepos.regions, query.region);
  const { items, total } = await repo.list({ filter, ...p });
  return { items, meta: buildMeta(total, p) };
}

async function getPublic(slug) {
  const a = await repo.findApprovedBySlug(slug);
  if (!a) throw ApiError.notFound('Agency not found');
  return a;
}

// ---- moderation ----
async function listAll(query) {
  const p = parsePagination(query);
  const filter = {};
  if (query.verification) filter.verification = query.verification;
  if (query.q) filter.$text = { $search: query.q };
  const { items, total } = await repo.list({ filter, ...p, select: '-description', populate: [{ path: 'owner', select: 'name email phone' }] });
  return { items: items.map(safe), meta: buildMeta(total, p) };
}

async function getForModerator(id) {
  const a = await repo.findById(id);
  if (!a) throw ApiError.notFound('Agency not found');
  return safe(await a.populate('owner', 'name email phone'));
}

async function verify(id, { verification, reason = '' }) {
  if (verification === 'rejected' && !reason.trim()) throw ApiError.badRequest('A reason is required when rejecting');
  const patch = { verification, rejectionReason: verification === 'rejected' ? reason : '', verifiedAt: verification === 'approved' ? new Date() : null };
  const a = await repo.update(id, patch);
  if (!a) throw ApiError.notFound('Agency not found');
  return safe(a);
}

module.exports = { getOwned, create, getMine, updateMine, addDocument, removeDocument, openDocument, openOwnDocument, listPublic, getPublic, listAll, getForModerator, verify };
