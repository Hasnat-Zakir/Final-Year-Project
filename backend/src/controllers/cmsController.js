const settings = require('../services/settingsService');
const homepage = require('../services/homepageService');
const pages = require('../services/pageService');
const media = require('../services/mediaService');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created, noContent } = require('../utils/response');

exports.getSettings = asyncHandler(async (req, res) => ok(res, await settings.getPublic()));
exports.updateSettings = asyncHandler(async (req, res) => ok(res, await settings.update(req.body)));

exports.listPublicSections = asyncHandler(async (req, res) => ok(res, await homepage.listPublic()));
exports.listAllSections = asyncHandler(async (req, res) => ok(res, await homepage.listAll()));
exports.createSection = asyncHandler(async (req, res) => created(res, await homepage.create(req.body)));
exports.updateSection = asyncHandler(async (req, res) => ok(res, await homepage.update(req.params.id, req.body)));
exports.removeSection = asyncHandler(async (req, res) => { await homepage.remove(req.params.id); noContent(res); });
exports.reorderSections = asyncHandler(async (req, res) => ok(res, await homepage.reorder(req.body.ids)));

exports.publicPage = asyncHandler(async (req, res) => ok(res, await pages.getPublished(req.params.slug)));
exports.listPages = asyncHandler(async (req, res) => { const { items, meta } = await pages.list(req.query); ok(res, items, meta); });
exports.getPage = asyncHandler(async (req, res) => ok(res, await pages.get(req.params.id)));
exports.createPage = asyncHandler(async (req, res) => created(res, await pages.create(req.body)));
exports.updatePage = asyncHandler(async (req, res) => ok(res, await pages.update(req.params.id, req.body)));
exports.removePage = asyncHandler(async (req, res) => { await pages.remove(req.params.id); noContent(res); });

exports.listMedia = asyncHandler(async (req, res) => { const { items, meta } = await media.list(req.query); ok(res, items, meta); });
exports.mediaFolders = asyncHandler(async (req, res) => ok(res, await media.folders()));
exports.mediaCategories = asyncHandler(async (req, res) => ok(res, await media.categories()));
exports.uploadMedia = asyncHandler(async (req, res) => created(res, await media.upload(req.file, req.body, req.user._id)));
exports.replaceMedia = asyncHandler(async (req, res) => ok(res, await media.replaceFile(req.params.id, req.file)));
exports.updateMedia = asyncHandler(async (req, res) => ok(res, await media.update(req.params.id, req.body)));
exports.removeMedia = asyncHandler(async (req, res) => { await media.remove(req.params.id, { force: req.query.force }); noContent(res); });
