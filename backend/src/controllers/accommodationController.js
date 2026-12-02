const props = require('../services/propertyService');
const roomSvc = require('../services/roomService');
const bookingSvc = require('../services/roomBookingService');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created, noContent } = require('../utils/response');

const page = (res, { items, meta }) => ok(res, items, meta);

exports.listPublic = asyncHandler(async (req, res) => page(res, await props.listPublic(req.query)));
exports.getPublic = asyncHandler(async (req, res) => ok(res, await props.getPublic(req.params.slug)));
exports.availability = asyncHandler(async (req, res) => ok(res, await bookingSvc.availability(req.params.slug, req.query)));

exports.listOwn = asyncHandler(async (req, res) => page(res, await props.listOwn(req.user, req.query)));
exports.getOwn = asyncHandler(async (req, res) => ok(res, await props.getOwn(req.user, req.params.id)));
exports.create = asyncHandler(async (req, res) => created(res, await props.create(req.user, req.body)));
exports.update = asyncHandler(async (req, res) => ok(res, await props.update(req.user, req.params.id, req.body)));
exports.publish = asyncHandler(async (req, res) => ok(res, await props.setStatus(req.user, req.params.id, req.body.published)));
exports.remove = asyncHandler(async (req, res) => { await props.remove(req.user, req.params.id); noContent(res); });

exports.listRooms = asyncHandler(async (req, res) => ok(res, await roomSvc.listForProperty(req.user, req.params.id)));
exports.createRoom = asyncHandler(async (req, res) => created(res, await roomSvc.create(req.user, req.params.id, req.body)));
exports.updateRoom = asyncHandler(async (req, res) => ok(res, await roomSvc.update(req.user, req.params.roomId, req.body)));
exports.removeRoom = asyncHandler(async (req, res) => { await roomSvc.remove(req.user, req.params.roomId); noContent(res); });

exports.listAll = asyncHandler(async (req, res) => page(res, await props.listAll(req.query)));
exports.verify = asyncHandler(async (req, res) => ok(res, await props.verify(req.params.id, req.body)));
exports.adminRemove = asyncHandler(async (req, res) => { await props.adminRemove(req.params.id); noContent(res); });

exports.requestBooking = asyncHandler(async (req, res) => created(res, await bookingSvc.request(req.user, req.body)));
exports.myBookings = asyncHandler(async (req, res) => page(res, await bookingSvc.listMine(req.user, req.query)));
exports.ownerBookings = asyncHandler(async (req, res) => page(res, await bookingSvc.listForOwner(req.user, req.query)));
exports.accept = asyncHandler(async (req, res) => ok(res, await bookingSvc.accept(req.user, req.params.id, req.body.note)));
exports.reject = asyncHandler(async (req, res) => ok(res, await bookingSvc.reject(req.user, req.params.id, req.body.note)));
exports.cancel = asyncHandler(async (req, res) => ok(res, await bookingSvc.cancel(req.user, req.params.id, req.body.note)));
