const router = require('express').Router();
const Joi = require('joi');
const rateLimit = require('express-rate-limit');
const validate = require('../middlewares/validate');
const svc = require('../services/weatherService');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');

const limiter = rateLimit({ windowMs: 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false, message: { success: false, message: 'Too many weather requests, slow down.' } });
const coords = { query: Joi.object({ lat: Joi.number().min(34.3).max(37.2).required(), lng: Joi.number().min(72.3).max(77.9).required() }) };
const bySlug = { params: Joi.object({ slug: Joi.string().lowercase().pattern(/^[a-z0-9-]+$/).max(100).required() }) };

router.get('/weather', limiter, validate(coords), asyncHandler(async (req, res) => ok(res, await svc.forecast(req.query))));
router.get('/weather/destination/:slug', limiter, validate(bySlug), asyncHandler(async (req, res) => ok(res, await svc.forDestination(req.params.slug))));

module.exports = router;
