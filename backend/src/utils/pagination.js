// Parses ?page&limit&sort into safe values.
function parsePagination(query, { maxLimit = 50, defaultSort = '-createdAt' } = {}) {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 12, 1), maxLimit);
  const sort = typeof query.sort === 'string' && /^-?[a-zA-Z_.]+$/.test(query.sort) ? query.sort : defaultSort;
  return { page, limit, skip: (page - 1) * limit, sort };
}
const buildMeta = (total, { page, limit }) => ({ total, page, limit, pages: Math.ceil(total / limit) });
module.exports = { parsePagination, buildMeta };
