const router = require('express').Router();
const Joi = require('joi');
const rateLimit = require('express-rate-limit');
const svc = require('../services/sosService');
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');
const { authenticate, authorize, can } = require('../middlewares/auth');

const limiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { success: false, message: 'Too many SOS requests.' } });
const code = Joi.string().pattern(/^[A-Za-z0-9-]{6,30}$/).required();
const id = { params: Joi.object({ id: Joi.string().hex().length(24).required() }) };
const list = { query: Joi.object({ status: Joi.string().valid('open', 'acknowledged', 'resolved'), page: Joi.number(), limit: Joi.number() }) };
const raiseSchema = { params: Joi.object({ tripId: code }), body: Joi.object({ message: Joi.string().trim().max(500).allow(''), lat: Joi.number().min(34.3).max(37.2), lng: Joi.number().min(72.3).max(77.9) }).and('lat', 'lng') };
const page = (fn) => asyncHandler(async (req, res) => { const { items, meta } = await fn(req); ok(res, items, meta); });

router.post('/trips/:tripId/sos', limiter, authenticate, authorize('tourist'), validate(raiseSchema), asyncHandler(async (req, res) => created(res, await svc.raise(req.user, req.params.tripId, req.body))));
router.get('/sos/mine', authenticate, authorize('tourist'), asyncHandler(async (req, res) => ok(res, await svc.listMine(req.user))));
router.get('/agency/me/sos', authenticate, authorize('agency'), validate(list), page((r) => svc.listForAgency(r.user, r.query)));
router.get('/sos/manage', authenticate, can('tracking:view:any'), validate(list), page((r) => svc.listAll(r.query)));
router.patch('/sos/:id/acknowledge', authenticate, authorize('agency', 'super_admin', 'admin'), validate(id), asyncHandler(async (req, res) => ok(res, await svc.setStatus(req.user, req.params.id, 'acknowledged'))));
router.patch('/sos/:id/resolve', authenticate, authorize('agency', 'super_admin', 'admin'), validate(id), asyncHandler(async (req, res) => ok(res, await svc.setStatus(req.user, req.params.id, 'resolved'))));

module.exports = router;
