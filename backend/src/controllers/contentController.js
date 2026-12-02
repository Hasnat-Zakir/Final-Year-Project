const asyncHandler = require('../utils/asyncHandler');
const { ok, created, noContent } = require('../utils/response');

// Builds the HTTP handlers for any content service.
module.exports = (svc) => ({
  list: asyncHandler(async (req, res) => { const { items, meta } = await svc.list(req.query); ok(res, items, meta); }),
  manageList: asyncHandler(async (req, res) => { const { items, meta } = await svc.list(req.query, { staff: true }); ok(res, items, meta); }),
  manageGet: asyncHandler(async (req, res) => ok(res, await svc.getById(req.params.id))),
  bySlug: asyncHandler(async (req, res) => ok(res, await svc.getBySlug(req.params.slug))),
  create: asyncHandler(async (req, res) => created(res, await svc.create(req.body))),
  update: asyncHandler(async (req, res) => ok(res, await svc.update(req.params.id, req.body))),
  publish: asyncHandler(async (req, res) => ok(res, await svc.setPublished(req.params.id, req.body.published))),
  remove: asyncHandler(async (req, res) => { await svc.remove(req.params.id); noContent(res); }),
});
