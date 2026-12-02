const Joi = require('joi');

const oid = Joi.string().hex().length(24);
const type = Joi.string().valid('property', 'agency');
const rating = Joi.number().integer().min(1).max(5);
const comment = Joi.string().trim().max(1500).allow('');

exports.create = { body: Joi.object({ targetType: type.required(), target: oid.required(), rating: rating.required(), comment }) };
exports.update = { params: Joi.object({ id: oid.required() }), body: Joi.object({ rating, comment }).min(1) };
exports.byId = { params: Joi.object({ id: oid.required() }) };
exports.target = { query: Joi.object({ targetType: type.required(), target: oid.required(), page: Joi.number(), limit: Joi.number() }) };
exports.manage = { query: Joi.object({ status: Joi.string().valid('published', 'hidden'), targetType: type, page: Joi.number(), limit: Joi.number() }) };
exports.moderate = { params: Joi.object({ id: oid.required() }), body: Joi.object({ status: Joi.string().valid('published', 'hidden').required(), reason: Joi.string().trim().max(300).allow('') }) };
