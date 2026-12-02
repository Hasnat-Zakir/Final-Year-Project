const Joi = require('joi');
const { PERMISSIONS } = require('../constants/permissions');

const id = Joi.object({ id: Joi.string().hex().length(24).required() });

exports.list = { query: Joi.object({ page: Joi.number(), limit: Joi.number(), sort: Joi.string(), q: Joi.string().max(80),
  status: Joi.string().valid('active', 'suspended'), role: Joi.string() }) };
exports.update = { params: id, body: Joi.object({ role: Joi.string(), status: Joi.string().valid('active', 'suspended'),
  name: Joi.string().trim().min(2).max(80), phone: Joi.string().trim().max(20) }).min(1) };
exports.idOnly = { params: id };
exports.roleCreate = { body: Joi.object({ name: Joi.string().lowercase().pattern(/^[a-z_]+$/).required(),
  label: Joi.string().trim().required(), permissions: Joi.array().items(Joi.string().valid(...PERMISSIONS)).default([]) }) };
exports.roleUpdate = { params: id, body: Joi.object({ label: Joi.string().trim(), permissions: Joi.array().items(Joi.string().valid(...PERMISSIONS)) }).min(1) };
