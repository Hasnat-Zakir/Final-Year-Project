const NodeCache = require('node-cache');
const { homepage: repo } = require('../repositories/cmsRepositories');
const ApiError = require('../utils/ApiError');
const { validateConfig } = require('../validators/sectionConfigs');

const cache = new NodeCache({ stdTTL: 120 });
const bust = () => cache.flushAll();

async function listPublic() {
  let items = cache.get('public');
  if (!items) {
    items = await repo.list({ enabled: true });
    cache.set('public', items);
  }
  return items;
}
const listAll = () => repo.list();

async function create(data) {
  data.config = validateConfig(data.type, data.config);
  data.order = await repo.nextOrder();
  const s = await repo.create(data);
  bust();
  return s;
}

async function update(id, patch) {
  const current = await repo.findById(id);
  if (!current) throw ApiError.notFound('Section not found');
  if (patch.config) patch.config = validateConfig(current.type, patch.config);
  const s = await repo.update(id, patch);
  bust();
  return s;
}

async function remove(id) {
  if (!(await repo.remove(id))) throw ApiError.notFound('Section not found');
  bust();
}

async function reorder(ids) {
  const ok = new Set(ids).size === ids.length && ids.length === (await repo.total()) && (await repo.countByIds(ids)) === ids.length;
  if (!ok) throw ApiError.badRequest('ids must list every section exactly once');
  await repo.reorder(ids);
  bust();
  return listAll();
}

module.exports = { listPublic, listAll, create, update, remove, reorder, invalidate: bust };
