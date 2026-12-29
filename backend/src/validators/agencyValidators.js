const Joi = require('joi');
const { IMAGE_PATTERN } = require('../utils/urls');
const { AGENCY_SERVICES, VEHICLE_TYPES } = require('../constants/agency');

const oid = Joi.string().hex().length(24);
const image = Joi.string().pattern(IMAGE_PATTERN).max(500);
const str = (n) => Joi.string().trim().max(n).allow('');
const day = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/);
const idP = { params: Joi.object({ id: oid.required() }) };
const slugP = { params: Joi.object({ slug: Joi.string().pattern(/^[a-z0-9-]+$/).required() }) };
const makeRequired = (fields, keys) => Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, keys.includes(k) ? v.required() : v]));

const agencyFields = {
  name: Joi.string().trim().min(2).max(120), logo: image.allow(''), summary: str(400), description: Joi.string().max(50000).allow(''),
  contact: Joi.object({ phone: str(30), email: Joi.string().email().allow(''), whatsapp: str(30), website: Joi.string().uri({ scheme: ['http', 'https'] }).allow('') }),
  address: str(300), region: oid, services: Joi.array().items(Joi.string().valid(...AGENCY_SERVICES)).unique(), licenseNumber: str(60),
};
const guideFields = { name: Joi.string().trim().max(80), phone: str(20), languages: Joi.array().items(Joi.string().trim().max(30)).max(10), experienceYears: Joi.number().integer().min(0).max(60), bio: str(600), active: Joi.boolean() };
const vehicleFields = { type: Joi.string().valid(...VEHICLE_TYPES), plate: Joi.string().trim().max(20), capacity: Joi.number().integer().min(1).max(100), driverName: str(80), driverPhone: str(20), active: Joi.boolean() };
const pkgFields = {
  title: Joi.string().trim().max(160), summary: str(400), description: Joi.string().max(50000).allow(''), images: Joi.array().items(image).max(20),
  price: Joi.number().min(0).max(100000000), destinations: Joi.array().items(oid).max(20).unique(), departureDate: day, returnDate: day,
  maxCapacity: Joi.number().integer().min(1).max(500),
  included: Joi.array().items(Joi.string().trim().max(200)).max(40), excluded: Joi.array().items(Joi.string().trim().max(200)).max(40),
  itinerary: Joi.array().max(60).items(Joi.object({ title: Joi.string().trim().max(120).required(), description: str(2000) })),
};

exports.idP = idP;
exports.slugP = slugP;
exports.agencyCreate = { body: Joi.object(makeRequired(agencyFields, ['name'])) };
exports.agencyUpdate = { body: Joi.object(agencyFields).min(1) };
exports.docUpload = { body: Joi.object({ name: str(80) }) };
exports.docParam = { params: Joi.object({ docId: oid.required() }) };
exports.docModerator = { params: Joi.object({ id: oid.required(), docId: oid.required() }) };
exports.verify = { ...idP, body: Joi.object({ verification: Joi.string().valid('approved', 'rejected', 'pending').required(), reason: str(500) }) };
exports.agencyList = { query: Joi.object({ page: Joi.number(), limit: Joi.number(), sort: Joi.string(), q: Joi.string().max(80), service: Joi.string().valid(...AGENCY_SERVICES), region: Joi.string().max(100), verification: Joi.string().valid('pending', 'approved', 'rejected') }) };

exports.guideCreate = { body: Joi.object(makeRequired(guideFields, ['name'])) };
exports.guideUpdate = { ...idP, body: Joi.object(guideFields).min(1) };
exports.vehicleCreate = { body: Joi.object(makeRequired(vehicleFields, ['type', 'plate', 'capacity'])) };
exports.vehicleUpdate = { ...idP, body: Joi.object(vehicleFields).min(1) };

exports.pkgCreate = { body: Joi.object(makeRequired(pkgFields, ['title', 'price', 'departureDate', 'returnDate', 'maxCapacity'])) };
exports.pkgUpdate = { ...idP, body: Joi.object(pkgFields).min(1) };
exports.pkgPublish = { ...idP, body: Joi.object({ published: Joi.boolean().required() }) };
exports.pkgManage = { query: Joi.object({ page: Joi.number(), limit: Joi.number(), q: Joi.string().max(80), status: Joi.string().valid('draft', 'published') }) };
exports.pkgStatus = { ...idP, body: Joi.object({ status: Joi.string().valid('draft', 'published').required() }) };
exports.pkgList = { query: Joi.object({
  page: Joi.number(), limit: Joi.number(), sort: Joi.string(), q: Joi.string().max(80), destination: Joi.string().max(100), agency: Joi.string().max(120),
  minPrice: Joi.number().min(0), maxPrice: Joi.number().min(0), from: day, to: day,
}) };
