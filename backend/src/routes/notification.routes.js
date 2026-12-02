const router = require('express').Router();
const Joi = require('joi');
const svc = require('../services/notificationService');
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { authenticate } = require('../middlewares/auth');

router.use('/notifications', authenticate);
router.get('/notifications', validate({ query: Joi.object({ page: Joi.number(), limit: Joi.number(), unread: Joi.boolean() }) }),
  asyncHandler(async (req, res) => { const { items, meta } = await svc.list(req.user, req.query); ok(res, items, meta); }));
router.post('/notifications/read-all', asyncHandler(async (req, res) => ok(res, { updated: await svc.markAllRead(req.user) })));
router.patch('/notifications/:id/read', validate({ params: Joi.object({ id: Joi.string().hex().length(24).required() }) }),
  asyncHandler(async (req, res) => ok(res, await svc.markRead(req.user, req.params.id))));

module.exports = router;
