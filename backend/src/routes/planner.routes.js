const router = require('express').Router();
const Joi = require('joi');
const svc = require('../services/plannerService');
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created, noContent } = require('../utils/response');
const { authenticate } = require('../middlewares/auth');

const oid = Joi.string().hex().length(24);
const id = { params: Joi.object({ id: oid.required() }) };
const fields = {
  title: Joi.string().trim().max(120), startDate: Joi.date().iso(), travellers: Joi.number().integer().min(1).max(50), notes: Joi.string().trim().max(2000).allow(''),
  days: Joi.array().max(30).items(Joi.object({ title: Joi.string().trim().max(100).allow(''), stops: Joi.array().max(10).items(Joi.object({ destination: oid.required(), note: Joi.string().trim().max(300).allow('') })).required() })),
};
const create = { body: Joi.object({ ...fields, title: fields.title.required() }) };
const update = { ...id, body: Joi.object(fields).min(1) };

router.get('/planner/lodging-prices', validate({ query: Joi.object({ region: oid }) }), asyncHandler(async (req, res) => ok(res, await svc.lodgingPrices(req.query.region))));
router.use('/plans', authenticate);
router.get('/plans', asyncHandler(async (req, res) => ok(res, await svc.list(req.user))));
router.post('/plans', validate(create), asyncHandler(async (req, res) => created(res, await svc.create(req.user, req.body))));
router.get('/plans/:id', validate(id), asyncHandler(async (req, res) => ok(res, await svc.getOwned(req.user, req.params.id))));
router.patch('/plans/:id', validate(update), asyncHandler(async (req, res) => ok(res, await svc.update(req.user, req.params.id, req.body))));
router.delete('/plans/:id', validate(id), asyncHandler(async (req, res) => { await svc.remove(req.user, req.params.id); noContent(res); }));

module.exports = router;
