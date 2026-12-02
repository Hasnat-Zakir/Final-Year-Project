const bookingSvc = require('../services/tourBookingService');
const paymentSvc = require('../services/paymentService');
const methodSvc = require('../services/paymentMethodService');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');

const page = (res, { items, meta }) => ok(res, items, meta);
const sendFile = (res, { stream, mimeType, name }) => {
  res.setHeader('Content-Type', mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(name)}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  stream.pipe(res);
};

exports.methodsPublic = asyncHandler(async (req, res) => ok(res, await methodSvc.listPublic()));
exports.methodsAll = asyncHandler(async (req, res) => ok(res, await methodSvc.listAll()));
exports.methodUpsert = asyncHandler(async (req, res) => ok(res, await methodSvc.upsert(req.params.type, req.body)));

exports.request = asyncHandler(async (req, res) => created(res, await bookingSvc.request(req.user, req.body)));
exports.mine = asyncHandler(async (req, res) => page(res, await bookingSvc.listMine(req.user, req.query)));
exports.one = asyncHandler(async (req, res) => ok(res, await bookingSvc.getOne(req.user, req.params.id)));
exports.cancel = asyncHandler(async (req, res) => ok(res, await bookingSvc.cancel(req.user, req.params.id, req.body?.note)));
exports.agencyList = asyncHandler(async (req, res) => page(res, await bookingSvc.listForAgency(req.user, req.query)));
exports.accept = asyncHandler(async (req, res) => ok(res, await bookingSvc.accept(req.user, req.params.id, req.body?.note)));
exports.reject = asyncHandler(async (req, res) => ok(res, await bookingSvc.reject(req.user, req.params.id, req.body?.note)));
exports.complete = asyncHandler(async (req, res) => ok(res, await bookingSvc.complete(req.user, req.params.id)));
exports.allBookings = asyncHandler(async (req, res) => page(res, await bookingSvc.listAll(req.query)));

exports.submitPayment = asyncHandler(async (req, res) => created(res, await paymentSvc.submit(req.user, req.params.id, req.body, req.file)));
exports.verify = asyncHandler(async (req, res) => ok(res, await paymentSvc.verify(req.user, req.params.id, req.body?.note)));
exports.rejectPayment = asyncHandler(async (req, res) => ok(res, await paymentSvc.reject(req.user, req.params.id, req.body?.reason)));
exports.refund = asyncHandler(async (req, res) => ok(res, await paymentSvc.refund(req.user, req.params.id, req.body?.note)));
exports.receipt = asyncHandler(async (req, res) => sendFile(res, await paymentSvc.openReceipt(req.user, req.params.id)));
exports.myPayments = asyncHandler(async (req, res) => page(res, await paymentSvc.listMine(req.user, req.query)));
exports.agencyPayments = asyncHandler(async (req, res) => page(res, await paymentSvc.listForAgency(req.user, req.query)));
exports.allPayments = asyncHandler(async (req, res) => page(res, await paymentSvc.listAll(req.query)));
exports.report = asyncHandler(async (req, res) => ok(res, await paymentSvc.report()));
