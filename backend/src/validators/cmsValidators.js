const Joi = require('joi');
const { LINK_PATTERN, IMAGE_PATTERN } = require('../utils/urls');
const { SECTION_TYPES } = require('../models/HomepageSection');

const id = Joi.object({ id: Joi.string().hex().length(24).required() });
const hex = Joi.string().pattern(/^#[0-9a-fA-F]{6}$/);
const link = Joi.string().pattern(LINK_PATTERN).max(500);
const image = Joi.string().pattern(IMAGE_PATTERN).max(500).allow('');
const str = (n) => Joi.string().trim().max(n).allow('');
const url = Joi.string().uri({ scheme: ['http', 'https'] }).allow('');

exports.settings = { body: Joi.object({
  siteName: Joi.string().trim().min(2).max(120), slogan: str(200), description: str(500), logo: image, favicon: image,
  colors: Joi.object({ primary: hex, secondary: hex }),
  contact: Joi.object({ email: Joi.string().email().allow(''), phones: Joi.array().items(str(30)).max(5), address: str(300), mapLink: url, hours: str(200) }),
  social: Joi.object({ facebook: url, instagram: url, twitter: url, youtube: url, whatsapp: str(40) }),
  footer: Joi.object({ text: str(500), links: Joi.array().max(12).items(Joi.object({ label: Joi.string().trim().max(60).required(), path: link.required() })) }),
  nav: Joi.array().max(12).items(Joi.object({ label: Joi.string().trim().max(40).required(), path: link.required(), order: Joi.number().integer().min(0).default(0), visible: Joi.boolean().default(true), group: Joi.string().trim().max(40).allow('').default('') })),
  seo: Joi.object({ title: str(70), description: str(200), keywords: str(200), ogImage: image }),
}).min(1) };

exports.sectionCreate = { body: Joi.object({
  type: Joi.string().valid(...SECTION_TYPES).required(), title: str(160), subtitle: str(400), enabled: Joi.boolean(), config: Joi.object().unknown(true),
}) };
exports.sectionUpdate = { params: id, body: Joi.object({ title: str(160), subtitle: str(400), enabled: Joi.boolean(), config: Joi.object().unknown(true) }).min(1) };
exports.reorder = { body: Joi.object({ ids: Joi.array().items(Joi.string().hex().length(24)).min(1).required() }) };
exports.idOnly = { params: id };

const slug = Joi.string().lowercase().pattern(/^[a-z0-9-]+$/).max(80);
exports.pageCreate = { body: Joi.object({
  slug: slug.required(), title: Joi.string().trim().max(160).required(), body: Joi.string().max(100000).allow(''),
  status: Joi.string().valid('draft', 'published'), seo: Joi.object({ description: str(200) }),
}) };
exports.pageUpdate = { params: id, body: Joi.object({
  slug, title: Joi.string().trim().max(160), body: Joi.string().max(100000).allow(''),
  status: Joi.string().valid('draft', 'published'), seo: Joi.object({ description: str(200) }),
}).min(1) };
exports.pageSlug = { params: Joi.object({ slug: Joi.string().pattern(/^[a-z0-9-]+$/).required() }) };
exports.pageList = { query: Joi.object({ page: Joi.number(), limit: Joi.number(), sort: Joi.string(), status: Joi.string().valid('draft', 'published') }) };

// Media folder: up to 5 lower-case segments such as regions/hunza/attabad-lake.
const folder = Joi.string().trim().lowercase().pattern(/^[a-z0-9][a-z0-9-]{0,59}(\/[a-z0-9][a-z0-9-]{0,59}){0,4}$/).messages({ 'string.pattern.base': 'Folder may only use letters, numbers, - and /' });
exports.mediaMeta = { body: Joi.object({ alt: str(300), category: Joi.string().trim().lowercase().max(40), folder }) };
exports.mediaUpdate = { params: id, body: Joi.object({ alt: str(300), category: Joi.string().trim().lowercase().max(40), folder }).min(1) };
exports.mediaList = { query: Joi.object({ page: Joi.number(), limit: Joi.number(), category: Joi.string().max(40), folder: Joi.string().max(200), q: Joi.string().max(80) }) };
exports.mediaDelete = { params: id, query: Joi.object({ force: Joi.boolean() }) };
