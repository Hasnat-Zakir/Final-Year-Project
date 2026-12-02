const router = require('express').Router();
const svc = require('../services/reviewService');
const v = require('../validators/reviewValidators');
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created, noContent } = require('../utils/response');
const { authenticate, authorize, can } = require('../middlewares/auth');

const tourist = [authenticate, authorize('tourist')];

router.get('/reviews', validate(v.target), asyncHandler(async (req, res) => { const { items, meta } = await svc.listFor(req.query.targetType, req.query.target, req.query); ok(res, items, meta); }));
router.get('/reviews/eligibility', ...tourist, validate(v.target), asyncHandler(async (req, res) => ok(res, await svc.eligibility(req.user, req.query.targetType, req.query.target))));
router.get('/reviews/manage', authenticate, can('review:moderate'), validate(v.manage), asyncHandler(async (req, res) => { const { items, meta } = await svc.listAll(req.query); ok(res, items, meta); }));
router.patch('/reviews/:id/moderate', authenticate, can('review:moderate'), validate(v.moderate), asyncHandler(async (req, res) => ok(res, await svc.moderate(req.params.id, req.body))));
router.post('/reviews', ...tourist, validate(v.create), asyncHandler(async (req, res) => created(res, await svc.create(req.user, req.body))));
router.patch('/reviews/:id', ...tourist, validate(v.update), asyncHandler(async (req, res) => ok(res, await svc.updateOwn(req.user, req.params.id, req.body))));
router.delete('/reviews/:id', ...tourist, validate(v.byId), asyncHandler(async (req, res) => { await svc.removeOwn(req.user, req.params.id); noContent(res); }));

module.exports = router;
