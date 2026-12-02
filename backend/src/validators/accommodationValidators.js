const Joi = require('joi');
const { IMAGE_PATTERN } = require('../utils/urls');
const { PROPERTY_TYPES, ROOM_TYPES, FACILITIES } = require('../constants/accommodation');

const oid = Joi.string().hex().length(24);
const image = Joi.string().pattern(IMAGE_PATTERN).max(500);
const str = (n) => Joi.string().trim().max(n).allow('');
const day = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/);
const gbLat = Joi.number().min(34.3).max(37.2);
const gbLng = Joi.number().min(72.3).max(77.9);
const id = { params: Joi.object({ id: oid.required() }) };
const slugParam = { params: Joi.object({ slug: Joi.string().pattern(/^[a-z0-9-]+$/).required() }) };

const propFields = {
  name: Joi.string().trim().max(120), type: Joi.string().valid(...PROPERTY_TYPES), region: oid, summary: str(400),
  description: Joi.string().max(50000).allow(''), images: Joi.array().items(image).max(30), address: str(300),
  lat: gbLat, lng: gbLng,
  contact: Joi.object({ phone: str(30), email: Joi.string().email().allow(''), whatsapp: str(30), website: Joi.string().uri({ scheme: ['http', 'https'] }).allow('') }),
  facilities: Joi.array().items(Joi.string().valid(...FACILITIES)).unique(),
};
const req = (keys) => Object.fromEntries(Object.entries(propFields).map(([k, v]) => [k, keys.includes(k) ? v.required() : v]));

const roomFields = {
  name: Joi.string().trim().max(100), type: Joi.string().valid(...ROOM_TYPES), description: str(1000), images: Joi.array().items(image).max(10),
  capacity: Joi.number().integer().min(1).max(20), pricePerNight: Joi.number().min(0).max(10000000), totalUnits: Joi.number().integer().min(1).max(500),
  amenities: Joi.array().items(Joi.string().trim().max(40)).max(20), active: Joi.boolean(),
};

exports.publicList = { query: Joi.object({
  page: Joi.number(), limit: Joi.number(), sort: Joi.string(), q: Joi.string().max(80), type: Joi.string().valid(...PROPERTY_TYPES),
  region: Joi.string().max(100), minPrice: Joi.number().min(0), maxPrice: Joi.number().min(0), facilities: Joi.string().max(300),
  verification: Joi.string().valid('pending', 'approved', 'rejected'),
}) };
exports.slug = slugParam;
exports.id = id;
exports.availability = { ...slugParam, query: Joi.object({ checkIn: day.required(), checkOut: day.required(), guests: Joi.number().integer().min(1).max(100) }) };

exports.propertyCreate = { body: Joi.object(req(['name', 'type', 'region', 'lat', 'lng'])).and('lat', 'lng') };
exports.propertyUpdate = { ...id, body: Joi.object(propFields).min(1).and('lat', 'lng') };
exports.publish = { ...id, body: Joi.object({ published: Joi.boolean().required() }) };
exports.verify = { ...id, body: Joi.object({ verification: Joi.string().valid('approved', 'rejected', 'pending').required(), reason: str(500) }) };

exports.roomCreate = { ...id, body: Joi.object(Object.fromEntries(Object.entries(roomFields).map(([k, v]) => [k, ['name', 'type', 'capacity', 'pricePerNight', 'totalUnits'].includes(k) ? v.required() : v]))) };
exports.roomUpdate = { params: Joi.object({ roomId: oid.required() }), body: Joi.object(roomFields).min(1) };
exports.roomId = { params: Joi.object({ roomId: oid.required() }) };

exports.bookingCreate = { body: Joi.object({ room: oid.required(), checkIn: day.required(), checkOut: day.required(),
  guests: Joi.number().integer().min(1).max(100).required(), units: Joi.number().integer().min(1).max(50), phone: str(20), note: str(500) }) };
exports.bookingList = { query: Joi.object({ page: Joi.number(), limit: Joi.number(), status: Joi.string().valid('requested', 'accepted', 'rejected', 'cancelled'), property: oid }) };
exports.bookingAction = { ...id, body: Joi.object({ note: str(500) }) };
