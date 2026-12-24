const Joi = require('joi');
const { IMAGE_PATTERN } = require('../utils/urls');
const { CATEGORIES, SEASONS } = require('../models/Destination');
const { KINDS } = require('../models/MapPlace');
const { LINK_PATTERN } = require('../utils/urls');
const { INTERESTS } = require('../models/TripRoute');

const oid = Joi.string().hex().length(24);
const image = Joi.string().pattern(IMAGE_PATTERN).max(500);
const str = (n) => Joi.string().trim().max(n).allow('');
const slug = Joi.string().lowercase().pattern(/^[a-z0-9-]+$/).max(100);
const status = Joi.string().valid('draft', 'published');
const lat = Joi.number().min(-90).max(90);
const lng = Joi.number().min(-180).max(180);
// Gilgit-Baltistan lies roughly within these bounds; this catches swapped/typo'd coordinates.
const gbLat = Joi.number().min(34.3).max(37.2);
const gbLng = Joi.number().min(72.3).max(77.9);

const common = { slug, status, featured: Joi.boolean(), needsReview: Joi.boolean() };
const idParam = { params: Joi.object({ id: oid.required() }) };
const slugParam = { params: Joi.object({ slug: slug.required() }) };
const listQuery = Joi.object({
  page: Joi.number(), limit: Joi.number(), sort: Joi.string(), q: Joi.string().max(80), status, featured: Joi.boolean(),
  tag: Joi.string().max(30), group: Joi.string().max(60),
  region: Joi.string().max(100), category: Joi.string().max(60), season: Joi.string().valid(...SEASONS), community: Joi.string().max(40),
});

const make = (create, update) => ({
  list: { query: listQuery }, bySlug: slugParam, byId: idParam,
  create: { body: Joi.object(create).and('lat', 'lng') },
  update: { params: idParam.params, body: Joi.object(update).min(1).and('lat', 'lng') },
  publish: { params: idParam.params, body: Joi.object({ published: Joi.boolean().required() }) },
});
const optional = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, v.optional ? v.optional() : v]));
const required = (obj, keys) => ({ ...obj, ...Object.fromEntries(keys.map((k) => [k, obj[k].required()])) });

const regionFields = { ...common, name: Joi.string().trim().max(100), summary: str(400), description: Joi.string().max(50000).allow(''), image: image.allow(''),
  images: Joi.array().items(image).max(20), languages: Joi.array().items(str(40)).max(10), lat: gbLat, lng: gbLng, order: Joi.number().integer() };
const destFields = { ...common, name: Joi.string().trim().max(120), region: oid, category: Joi.string().valid(...CATEGORIES), summary: str(400),
  description: Joi.string().max(50000).allow(''), images: Joi.array().items(image).max(30), lat: gbLat, lng: gbLng,
  bestSeason: Joi.array().items(Joi.string().valid(...SEASONS)).unique(), visitDuration: str(80), accessibility: str(600),
  nearby: Joi.array().items(oid).max(12), culturalSignificance: Joi.string().max(20000).allow('') };
const catFields = { ...common, name: Joi.string().trim().max(80), description: str(600), image: image.allow(''), images: Joi.array().items(image).max(30), order: Joi.number().integer() };
const artFields = { ...common, category: oid, title: Joi.string().trim().max(160), summary: str(400), body: Joi.string().max(100000).allow(''),
  images: Joi.array().items(image).max(30), regions: Joi.array().items(oid).max(11), communities: Joi.array().items(Joi.string().trim().max(40)).max(10),
  facts: Joi.array().items(Joi.object({ label: Joi.string().trim().max(60).required(), value: Joi.string().trim().max(400).required() })).max(20),
  lat: gbLat, lng: gbLng, sources: str(1000) };

const blogFields = { ...common, title: Joi.string().trim().max(160), summary: str(400), body: Joi.string().max(100000).allow(''), image: image.allow(''),
  tags: Joi.array().items(Joi.string().trim().max(30)).max(10), authorName: str(80) };
const faqFields = { ...common, question: Joi.string().trim().max(250), answer: Joi.string().max(5000), group: str(60), order: Joi.number().integer() };
const testimonialFields = { ...common, name: Joi.string().trim().max(80), location: str(80), quote: Joi.string().trim().max(800), rating: Joi.number().integer().min(1).max(5), image: image.allow(''), order: Joi.number().integer() };
const emergencyFields = { ...common, name: Joi.string().trim().max(100), phone: Joi.string().trim().pattern(/^[+0-9][0-9\s()-]{2,28}$/).messages({ 'string.pattern.base': 'Enter a valid phone number' }), description: str(300), area: str(80), order: Joi.number().integer() };

const placeFields = { ...common, name: Joi.string().trim().max(120), kind: Joi.string().valid(...KINDS), region: oid, summary: str(400),
  description: Joi.string().max(50000).allow(''), images: Joi.array().items(image).max(30), lat: gbLat, lng: gbLng,
  phone: str(40), website: Joi.string().trim().pattern(LINK_PATTERN).max(300).allow('') };

const routeFields = { ...common, name: Joi.string().trim().max(120), summary: str(400), startPoint: str(80), bestMonths: str(80),
  interests: Joi.array().items(Joi.string().valid(...INTERESTS)).unique(), images: Joi.array().items(image).max(20), order: Joi.number().integer(),
  days: Joi.array().min(1).max(30).items(Joi.object({ title: Joi.string().trim().max(100).required(), destinations: Joi.array().items(oid).max(10),
    km: Joi.number().min(0).max(1000), extraCost: Joi.number().min(0).max(1000000), note: str(400) })) };

module.exports = {
  tripRoutes: make(required(routeFields, ['name', 'days']), optional(routeFields)),
  places: make(required(placeFields, ['name', 'kind', 'region', 'lat', 'lng']), optional(placeFields)),
  blog: make(required(blogFields, ['title']), optional(blogFields)),
  faqs: make(required(faqFields, ['question', 'answer']), optional(faqFields)),
  testimonials: make(required(testimonialFields, ['name', 'quote']), optional(testimonialFields)),
  emergency: make(required(emergencyFields, ['name', 'phone']), optional(emergencyFields)),
  regions: make(required(regionFields, ['name']), optional(regionFields)),
  destinations: make(required(destFields, ['name', 'region', 'category', 'lat', 'lng']), optional(destFields)),
  categories: make(required(catFields, ['name']), optional(catFields)),
  articles: make(required(artFields, ['category', 'title']), optional(artFields)),
  _bounds: { lat, lng },
};
