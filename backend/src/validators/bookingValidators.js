const Joi = require('joi');
const { IMAGE_PATTERN } = require('../utils/urls');

const oid = Joi.string().hex().length(24);
const str = (n) => Joi.string().trim().max(n).allow('');
const idP = { params: Joi.object({ id: oid.required() }) };
const METHODS = ['easypaisa', 'jazzcash', 'bank_transfer'];

exports.idP = idP;
exports.bookingCreate = { body: Joi.object({
  package: oid.required(), seats: Joi.number().integer().min(1).max(20).required(),
  travellers: Joi.array().items(Joi.object({ name: Joi.string().trim().min(2).max(80).required(), age: Joi.number().integer().min(0).max(120) })).min(1).max(20).required(),
  phone: Joi.string().trim().pattern(/^[+0-9][0-9\s-]{6,18}$/).required().messages({ 'string.pattern.base': 'Enter a valid phone number' }), note: str(500),
}) };
exports.bookingList = { query: Joi.object({
  page: Joi.number(), limit: Joi.number(), status: Joi.string().valid('requested', 'accepted', 'confirmed', 'rejected', 'cancelled', 'completed'),
  paymentStatus: Joi.string().valid('unpaid', 'pending_verification', 'verified', 'rejected', 'refunded'), package: oid,
}) };
exports.note = { ...idP, body: Joi.object({ note: str(500) }) };
exports.paymentSubmit = { ...idP, body: Joi.object({ method: Joi.string().valid(...METHODS).required(), transactionRef: Joi.string().trim().pattern(/^[A-Za-z0-9-]{4,40}$/).required().messages({ 'string.pattern.base': 'Transaction ID must be 4-40 letters, numbers or dashes' }) }) };
exports.paymentReject = { ...idP, body: Joi.object({ reason: Joi.string().trim().min(3).max(500).required() }) };
exports.paymentList = { query: Joi.object({ page: Joi.number(), limit: Joi.number(), status: Joi.string().valid('pending_verification', 'verified', 'rejected', 'refunded'), method: Joi.string().valid(...METHODS) }) };
exports.methodParam = { params: Joi.object({ type: Joi.string().valid(...METHODS).required() }) };
exports.methodUpsert = { ...exports.methodParam, body: Joi.object({
  enabled: Joi.boolean(), accountTitle: str(100), accountNumber: str(40), bankName: str(100), iban: str(40), branch: str(150), instructions: str(1500), qrImage: Joi.string().pattern(IMAGE_PATTERN).max(500).allow(''),
}).min(1) };
