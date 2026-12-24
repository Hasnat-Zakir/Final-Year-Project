const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const validate = require('../middlewares/validate');
const v = require('../validators/mapValidators');
const svc = require('../services/mapService');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');

const typesOf = (q) => (q.types ? [...new Set(q.types.split(','))] : ['destination', 'property', 'place']);
const routeLimiter = rateLimit({ windowMs: 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { success: false, message: 'Too many route requests, slow down.' } });

router.get('/map/points', validate(v.points), asyncHandler(async (req, res) => ok(res, await svc.points({ types: typesOf(req.query), region: req.query.region }))));
router.get('/map/nearby', validate(v.nearby), asyncHandler(async (req, res) => {
  const { lat, lng, radiusKm, limit } = req.query;
  ok(res, await svc.nearby({ lat, lng, radiusKm, limit, types: typesOf(req.query) }));
}));
router.post('/map/route', routeLimiter, validate(v.route), asyncHandler(async (req, res) => ok(res, await svc.route(req.body.waypoints))));

module.exports = router;
