const svc = require('../services/userService');
const roleSvc = require('../services/roleService');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created, noContent } = require('../utils/response');

exports.list = asyncHandler(async (req, res) => { const { items, meta } = await svc.list(req.query); ok(res, items, meta); });
exports.get = asyncHandler(async (req, res) => ok(res, await svc.get(req.params.id)));
exports.update = asyncHandler(async (req, res) => ok(res, await svc.adminUpdate(req.user, req.params.id, req.body)));
exports.remove = asyncHandler(async (req, res) => { await svc.remove(req.user, req.params.id); noContent(res); });

exports.roles = asyncHandler(async (req, res) => ok(res, await roleSvc.list()));
exports.permissions = asyncHandler(async (req, res) => ok(res, roleSvc.permissions()));
exports.createRole = asyncHandler(async (req, res) => created(res, await roleSvc.create(req.body)));
exports.updateRole = asyncHandler(async (req, res) => ok(res, await roleSvc.update(req.params.id, req.body)));
exports.removeRole = asyncHandler(async (req, res) => { await roleSvc.remove(req.params.id); noContent(res); });
