const router = require('express').Router();
const Joi = require('joi');
const svc = require('../services/tripBookingService');
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');
const { authenticate, authorize, can } = require('../middlewares/auth');
const { upload } = require('../utils/documentUpload');
const { STYLE_KEYS } = require('../models/PlannerSettings');

const oid = Joi.string().hex().length(24);
const trip = {
  route: Joi.string().trim().max(200).required(), style: Joi.string().valid(...STYLE_KEYS).required(),
  startDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(), travellers: Joi.number().integer().min(1).max(50).required(),
  arrival: Joi.string().max(20).default('none'),
  stays: Joi.object().pattern(/^\d{1,2}$/, oid).default({}), // night number -> hotel the traveller picked instead of the suggestion
};
const tourist = [authenticate, authorize('tourist')];
const id = { params: Joi.object({ id: oid.required() }) };

// Public: the priced plan and live hotel availability for given dates (nothing is saved).
router.post('/trip-bookings/quote', validate({ body: Joi.object(trip) }), asyncHandler(async (req, res) => ok(res, await svc.quote(req.body))));

// Sent as a form so the payment screenshot can travel with it; numbers and the hotel choices arrive as text.
const parseForm = (req, res, next) => {
  const b = req.body || {};
  if (typeof b.travellers === 'string' && b.travellers !== '') b.travellers = Number(b.travellers);
  if (typeof b.stays === 'string') { try { b.stays = JSON.parse(b.stays || '{}'); } catch { b.stays = {}; } }
  next();
};
router.post('/trip-bookings', ...tourist, upload, parseForm, validate({ body: Joi.object({ ...trip,
  clientToken: Joi.string().trim().min(8).max(64).required(), phone: Joi.string().trim().pattern(/^[0-9+\-\s()]{7,20}$/).required(), note: Joi.string().trim().max(300).allow(''),
  method: Joi.string().valid('easypaisa', 'jazzcash', 'bank_transfer'), transactionRef: Joi.string().trim().min(4).max(40) }) }),
asyncHandler(async (req, res) => { const r = await svc.create(req.user, req.body, req.file); return r.duplicate ? ok(res, r) : created(res, r); }));
router.get('/trip-bookings/:id/receipt', authenticate, validate(id), asyncHandler(async (req, res) => {
  const { stream, mimeType, name } = await svc.openReceipt(req.user, req.params.id);
  res.setHeader('Content-Type', mimeType); res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(name)}"`); res.setHeader('Cache-Control', 'private, no-store');
  stream.pipe(res);
}));
router.get('/trip-bookings/mine', ...tourist, validate({ query: Joi.object({ page: Joi.number(), limit: Joi.number() }) }), asyncHandler(async (req, res) => { const r = await svc.listMine(req.user, req.query); ok(res, r.items, r.meta); }));
router.get('/trip-bookings/manage', authenticate, can('property:moderate'), validate({ query: Joi.object({ page: Joi.number(), limit: Joi.number(), q: Joi.string().max(80), status: Joi.string().valid('pending', 'confirmed', 'rejected', 'cancelled') }) }),
  asyncHandler(async (req, res) => { const r = await svc.listAll(req.query); ok(res, r.items, r.meta); }));
router.get('/trip-bookings/:id', ...tourist, validate(id), asyncHandler(async (req, res) => ok(res, await svc.getMine(req.user, req.params.id))));
router.patch('/trip-bookings/:id/confirm', authenticate, can('property:moderate'), validate({ ...id, body: Joi.object({ note: Joi.string().trim().max(500).allow('') }) }), asyncHandler(async (req, res) => ok(res, await svc.decide(req.user, req.params.id, 'confirmed', req.body.note))));
router.patch('/trip-bookings/:id/reject', authenticate, can('property:moderate'), validate({ ...id, body: Joi.object({ note: Joi.string().trim().max(500).allow('') }) }), asyncHandler(async (req, res) => ok(res, await svc.decide(req.user, req.params.id, 'rejected', req.body.note))));
router.patch('/trip-bookings/:id/cancel', ...tourist, validate(id), asyncHandler(async (req, res) => ok(res, await svc.cancel(req.user, req.params.id))));

module.exports = router;
