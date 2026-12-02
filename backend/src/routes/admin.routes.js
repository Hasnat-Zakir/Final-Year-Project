const router = require('express').Router();
const Joi = require('joi');
const svc = require('../services/statsService');
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { authenticate, can } = require('../middlewares/auth');

const dates = { query: Joi.object({ from: Joi.date().iso(), to: Joi.date().iso().min(Joi.ref('from')) }) };

const csv = (name, fn) => asyncHandler(async (req, res) => {
  const body = await fn(req.query);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(`﻿${body}`); // BOM so Excel reads UTF-8
});

router.get('/admin/stats', authenticate, can('report:read'), asyncHandler(async (req, res) => ok(res, await svc.overview())));
router.get('/admin/reports/bookings.csv', authenticate, can('report:read'), validate(dates), csv('bookings', svc.bookingsCsv));
router.get('/admin/reports/payments.csv', authenticate, can('payment:verify:any'), validate(dates), csv('payments', svc.paymentsCsv));

module.exports = router;
