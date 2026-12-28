const router = require('express').Router();
const Joi = require('joi');
const svc = require('../services/contactService');
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created, noContent } = require('../utils/response');
const { authenticate, can } = require('../middlewares/auth');
const { contactLimiter } = require('../middlewares/security');
const { verifyAccess } = require('../utils/tokens');

const oid = Joi.string().hex().length(24);
const body = Joi.object({
  name: Joi.string().trim().min(2).max(80).required(),
  email: Joi.string().trim().email().max(120).allow(''),
  phone: Joi.string().trim().pattern(/^[0-9+\-\s()]{7,20}$/).allow(''),
  message: Joi.string().trim().min(5).max(1500).required(),
  page: Joi.string().trim().max(200).allow(''),
  website: Joi.string().max(200).allow(''), // hidden field: only bots fill it in
}).or('email', 'phone').messages({ 'object.missing': 'Please give an email address or a phone number so we can reply' });

// Public: anyone can write to the team. A logged-in sender is linked to their account when a valid token is sent.
router.post('/contact', contactLimiter, validate({ body }), asyncHandler(async (req, res) => {
  if (req.body.website) return created(res, { received: true }); // bot: pretend it worked, store nothing
  let userId;
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) { try { userId = verifyAccess(h.slice(7)).sub; } catch { /* anonymous */ } }
  await svc.create(req.body, userId);
  created(res, { received: true });
}));

const staff = [authenticate, can('content:manage')];
router.get('/contact-messages', ...staff, validate({ query: Joi.object({ page: Joi.number(), limit: Joi.number(), status: Joi.string().valid('new', 'read', 'replied', 'archived') }) }),
  asyncHandler(async (req, res) => { const r = await svc.list(req.query); ok(res, r.items, r.meta); }));
router.patch('/contact-messages/:id', ...staff, validate({ params: Joi.object({ id: oid.required() }), body: Joi.object({ status: Joi.string().valid('new', 'read', 'replied', 'archived').required() }) }),
  asyncHandler(async (req, res) => ok(res, await svc.setStatus(req.params.id, req.body.status))));
router.delete('/contact-messages/:id', ...staff, validate({ params: Joi.object({ id: oid.required() }) }), asyncHandler(async (req, res) => { await svc.remove(req.params.id); noContent(res); }));

module.exports = router;
