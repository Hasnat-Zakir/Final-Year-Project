const Joi = require('joi');

const CODE = /^[A-Za-z0-9-]{6,30}$/;
const lat = Joi.number().min(34.3).max(37.2).required(); // Gilgit-Baltistan bounds
const lng = Joi.number().min(72.3).max(77.9).required();

exports.tripCodeSchema = Joi.string().pattern(CODE).uppercase().required();
exports.locationSchema = Joi.object({ tripId: Joi.string().pattern(CODE).uppercase().required(), lat, lng, accuracy: Joi.number().min(0).max(100000) });

const code = { params: Joi.object({ tripId: Joi.string().pattern(CODE).required() }) };
const oid = Joi.string().hex().length(24);
exports.code = code;
exports.assign = { ...code, body: Joi.object({ guides: Joi.array().items(oid).max(10).default([]), vehicles: Joi.array().items(oid).max(10).default([]) }) };
exports.consent = { ...code, body: Joi.object({ granted: Joi.boolean().required() }) };
