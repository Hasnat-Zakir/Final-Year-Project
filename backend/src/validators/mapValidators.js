const Joi = require('joi');

const lat = Joi.number().min(34.3).max(37.2); // Gilgit-Baltistan bounds (same as content validators)
const lng = Joi.number().min(72.3).max(77.9);
const types = Joi.string().valid('destination', 'property', 'destination,property', 'property,destination');

exports.points = { query: Joi.object({ types, region: Joi.string().hex().length(24) }) };
exports.nearby = { query: Joi.object({ lat: lat.required(), lng: lng.required(), radiusKm: Joi.number().min(1).max(200).default(50), types, limit: Joi.number().integer().min(1).max(50).default(20) }) };
exports.route = { body: Joi.object({ waypoints: Joi.array().items(Joi.object({ lat: lat.required(), lng: lng.required() })).min(2).max(10).required() }) };
