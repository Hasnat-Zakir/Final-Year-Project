const router = require('express').Router();
const svc = require('../services/trackingService');
const v = require('../validators/trackingValidators');
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { authenticate, authorize } = require('../middlewares/auth');

const agency = [authenticate, authorize('agency')];
const tourist = [authenticate, authorize('tourist')];
const h = (fn) => asyncHandler(async (req, res) => ok(res, await fn(req)));

router.get('/agency/me/trips', ...agency, h((r) => svc.listForAgency(r.user)));
router.patch('/agency/me/trips/:tripId/assignments', ...agency, validate(v.assign), h((r) => svc.assign(r.user, r.params.tripId, r.body)));
router.post('/agency/me/trips/:tripId/start', ...agency, validate(v.code), h((r) => svc.start(r.user, r.params.tripId)));
router.post('/agency/me/trips/:tripId/end', ...agency, validate(v.code), h((r) => svc.end(r.user, r.params.tripId)));

router.get('/trips/mine', ...tourist, h((r) => svc.listMine(r.user)));
router.get('/trips/:tripId/consent', ...tourist, validate(v.code), h((r) => svc.getConsent(r.user, r.params.tripId)));
router.put('/trips/:tripId/consent', ...tourist, validate(v.consent), h((r) => svc.setConsent(r.user, r.params.tripId, r.body.granted)));
router.get('/trips/:tripId/live', authenticate, validate(v.code), h((r) => svc.snapshot(r.user, r.params.tripId)));

module.exports = router;
