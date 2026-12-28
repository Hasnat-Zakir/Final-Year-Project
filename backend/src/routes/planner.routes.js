const router = require('express').Router();
const Joi = require('joi');
const svc = require('../services/plannerService');
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created, noContent } = require('../utils/response');
const { authenticate, can } = require('../middlewares/auth');
const budget = require('../services/budgetPlannerService');
const { STYLE_KEYS } = require('../models/PlannerSettings');
const { INTERESTS } = require('../models/TripRoute');

const oid = Joi.string().hex().length(24);
const id = { params: Joi.object({ id: oid.required() }) };
const fields = {
  title: Joi.string().trim().max(120), startDate: Joi.date().iso(), travellers: Joi.number().integer().min(1).max(50), notes: Joi.string().trim().max(2000).allow(''),
  days: Joi.array().max(30).items(Joi.object({ title: Joi.string().trim().max(100).allow(''), stops: Joi.array().max(10).items(Joi.object({ destination: oid.required(), note: Joi.string().trim().max(300).allow('') })).required(), stay: oid.allow(null, '') })),
};
const create = { body: Joi.object({ ...fields, title: fields.title.required() }) };
const update = { ...id, body: Joi.object(fields).min(1) };

// ---- Budget planner (public) and its admin-managed rates
const money = Joi.number().integer().min(0).max(100000000);
const settingsBody = Joi.object({
  styles: Joi.array().length(3).items(Joi.object({ key: Joi.string().valid(...STYLE_KEYS).required(), label: Joi.string().trim().max(40).required(),
    description: Joi.string().trim().max(200).allow(''), foodPerPersonPerDay: money.required(), activitiesPerPersonPerDay: money.required() })),
  vehicles: Joi.array().min(1).max(10).items(Joi.object({ name: Joi.string().trim().max(60).required(), seats: Joi.number().integer().min(1).max(60).required(), perDay: money.required(), perKm: money.required() })),
  arrival: Joi.array().max(5).items(Joi.object({ key: Joi.string().trim().max(20).required(), label: Joi.string().trim().max(80).required(), perPerson: money.required() })),
  peoplePerRoom: Joi.number().integer().min(1).max(6), bufferPercent: Joi.number().min(0).max(100), stayRadiusKm: Joi.number().min(1).max(200), note: Joi.string().trim().max(600).allow(''),
}).min(1);
router.get('/planner/settings', asyncHandler(async (req, res) => ok(res, await budget.getSettings())));
router.patch('/planner/settings', authenticate, can('content:manage'), validate({ body: settingsBody }), asyncHandler(async (req, res) => ok(res, await budget.updateSettings(req.body))));
// Planning a trip needs an account (so we always have a valid email to reach the traveller).
router.post('/planner/budget', authenticate, validate({ body: Joi.object({
  budget: Joi.number().integer().min(0).max(100000000), days: Joi.number().integer().min(1).max(30), travellers: Joi.number().integer().min(1).max(50).default(2),
  interests: Joi.array().items(Joi.string().valid(...INTERESTS)).max(INTERESTS.length).default([]), style: Joi.string().valid(...STYLE_KEYS), arrival: Joi.string().max(20).default('none'),
}) }), asyncHandler(async (req, res) => ok(res, await budget.generate(req.body))));
router.get('/planner/stay-prices', authenticate, can('property:moderate'), asyncHandler(async (req, res) => ok(res, await budget.listStayPrices())));
router.patch('/planner/rooms/:id', authenticate, can('property:moderate'), validate({ ...id, body: Joi.object({ pricePerNight: money, active: Joi.boolean() }).min(1) }),
  asyncHandler(async (req, res) => ok(res, await budget.updateRoomPrice(req.params.id, req.body))));

router.get('/planner/lodging-prices', validate({ query: Joi.object({ region: oid }) }), asyncHandler(async (req, res) => ok(res, await svc.lodgingPrices(req.query.region))));
// Stays and guided tours that match the destinations in a plan (public data only).
router.get('/planner/suggestions', validate({ query: Joi.object({ destinations: Joi.string().pattern(/^[0-9a-f]{24}(,[0-9a-f]{24}){0,99}$/).allow('') }) }), asyncHandler(async (req, res) => ok(res, await svc.suggestions((req.query.destinations || '').split(',').filter(Boolean)))));
router.use('/plans', authenticate);
router.post('/plans/from-package/:slug', validate({ params: Joi.object({ slug: Joi.string().max(200).required() }) }), asyncHandler(async (req, res) => created(res, await svc.fromPackage(req.user, req.params.slug))));
router.get('/plans', asyncHandler(async (req, res) => ok(res, await svc.list(req.user))));
router.post('/plans', validate(create), asyncHandler(async (req, res) => created(res, await svc.create(req.user, req.body))));
router.get('/plans/:id', validate(id), asyncHandler(async (req, res) => ok(res, await svc.getOwned(req.user, req.params.id))));
router.patch('/plans/:id', validate(update), asyncHandler(async (req, res) => ok(res, await svc.update(req.user, req.params.id, req.body))));
router.delete('/plans/:id', validate(id), asyncHandler(async (req, res) => { await svc.remove(req.user, req.params.id); noContent(res); }));

module.exports = router;
