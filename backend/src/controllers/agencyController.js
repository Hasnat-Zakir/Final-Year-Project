const agencySvc = require('../services/agencyService');
const pkgSvc = require('../services/packageService');
const fleet = { guides: require('../services/fleetService')('guides', 'Guide'), vehicles: require('../services/fleetService')('vehicles', 'Vehicle') };
const asyncHandler = require('../utils/asyncHandler');
const { ok, created, noContent } = require('../utils/response');

const page = (res, { items, meta }) => ok(res, items, meta);

// Streams a private document with headers that prevent caching or content sniffing.
const sendDoc = (res, { stream, mimeType, name }) => {
  res.setHeader('Content-Type', mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(name)}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  stream.pipe(res);
};

exports.listAgencies = asyncHandler(async (req, res) => page(res, await agencySvc.listPublic(req.query)));
exports.getAgency = asyncHandler(async (req, res) => ok(res, await agencySvc.getPublic(req.params.slug)));

exports.createMine = asyncHandler(async (req, res) => created(res, await agencySvc.create(req.user, req.body)));
exports.getMine = asyncHandler(async (req, res) => ok(res, await agencySvc.getMine(req.user)));
exports.updateMine = asyncHandler(async (req, res) => ok(res, await agencySvc.updateMine(req.user, req.body)));
exports.addDoc = asyncHandler(async (req, res) => created(res, await agencySvc.addDocument(req.user, req.file, req.body.name)));
exports.removeDoc = asyncHandler(async (req, res) => ok(res, await agencySvc.removeDocument(req.user, req.params.docId)));
exports.openOwnDoc = asyncHandler(async (req, res) => sendDoc(res, await agencySvc.openOwnDocument(req.user, req.params.docId)));

exports.manageList = asyncHandler(async (req, res) => page(res, await agencySvc.listAll(req.query)));
exports.manageGet = asyncHandler(async (req, res) => ok(res, await agencySvc.getForModerator(req.params.id)));
exports.verify = asyncHandler(async (req, res) => ok(res, await agencySvc.verify(req.params.id, req.body)));
exports.openDocModerator = asyncHandler(async (req, res) => sendDoc(res, await agencySvc.openDocument(req.params.id, req.params.docId)));

exports.fleet = (kind) => ({
  list: asyncHandler(async (req, res) => ok(res, await fleet[kind].list(req.user))),
  create: asyncHandler(async (req, res) => created(res, await fleet[kind].create(req.user, req.body))),
  update: asyncHandler(async (req, res) => ok(res, await fleet[kind].update(req.user, req.params.id, req.body))),
  remove: asyncHandler(async (req, res) => { await fleet[kind].remove(req.user, req.params.id); noContent(res); }),
});

exports.listPackages = asyncHandler(async (req, res) => page(res, await pkgSvc.listPublic(req.query)));
exports.getPackage = asyncHandler(async (req, res) => ok(res, await pkgSvc.getPublic(req.params.slug)));
exports.ownPackages = asyncHandler(async (req, res) => page(res, await pkgSvc.listOwn(req.user, req.query)));
exports.ownPackage = asyncHandler(async (req, res) => ok(res, await pkgSvc.getOwn(req.user, req.params.id)));
exports.createPackage = asyncHandler(async (req, res) => created(res, await pkgSvc.create(req.user, req.body)));
exports.updatePackage = asyncHandler(async (req, res) => ok(res, await pkgSvc.update(req.user, req.params.id, req.body)));
exports.publishPackage = asyncHandler(async (req, res) => ok(res, await pkgSvc.setPublished(req.user, req.params.id, req.body.published)));
exports.managePackages = asyncHandler(async (req, res) => page(res, await pkgSvc.listManage(req.query)));
exports.adminPackage = asyncHandler(async (req, res) => ok(res, await pkgSvc.adminGet(req.params.id)));
exports.adminUpdatePackage = asyncHandler(async (req, res) => ok(res, await pkgSvc.adminUpdate(req.params.id, req.body)));
exports.adminPackageStatus = asyncHandler(async (req, res) => ok(res, await pkgSvc.adminSetStatus(req.params.id, req.body.status)));
exports.adminRemovePackage = asyncHandler(async (req, res) => { await pkgSvc.adminRemove(req.params.id); noContent(res); });
exports.removePackage = asyncHandler(async (req, res) => { await pkgSvc.remove(req.user, req.params.id); noContent(res); });
