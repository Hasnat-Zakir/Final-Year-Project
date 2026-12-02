const repos = require('../repositories/agencyRepositories');
const { getOwned } = require('./agencyService');
const ApiError = require('../utils/ApiError');

// Guides and vehicles: agency-owned lists. `kind` is 'guides' | 'vehicles'.
module.exports = (kind, label) => {
  const repo = repos[kind];
  const owned = async (user, id) => {
    const agency = await getOwned(user);
    const rec = await repo.findOwned(id, agency._id);
    if (!rec) throw ApiError.notFound(`${label} not found`);
    return rec;
  };
  return {
    list: async (user) => repo.list((await getOwned(user))._id),
    create: async (user, data) => repo.create({ ...data, agency: (await getOwned(user))._id }),
    update: async (user, id, patch) => { await owned(user, id); return repo.update(id, patch); },
    remove: async (user, id) => { await owned(user, id); await repo.remove(id); },
  };
};
