const { pages: repo } = require('../repositories/cmsRepositories');
const ApiError = require('../utils/ApiError');
const { parsePagination, buildMeta } = require('../utils/pagination');

async function getPublished(slug) {
  const p = await repo.findOne({ slug, status: 'published' }).lean();
  if (!p) throw ApiError.notFound('Page not found');
  return p;
}

async function list(query) {
  const p = parsePagination(query, { defaultSort: 'title' });
  const filter = query.status ? { status: query.status } : {};
  const { items, total } = await repo.list({ filter, ...p });
  return { items, meta: buildMeta(total, p) };
}

async function get(id) {
  const p = await repo.findById(id);
  if (!p) throw ApiError.notFound('Page not found');
  return p;
}
const create = (data) => repo.create(data);
async function update(id, patch) {
  const p = await repo.update(id, patch);
  if (!p) throw ApiError.notFound('Page not found');
  return p;
}
async function remove(id) {
  if (!(await repo.remove(id))) throw ApiError.notFound('Page not found');
}

module.exports = { getPublished, list, get, create, update, remove };
