const Joi = require('joi');
const ApiError = require('../utils/ApiError');
const { LINK_PATTERN, IMAGE_PATTERN } = require('../utils/urls');

const link = Joi.string().pattern(LINK_PATTERN).max(500).allow('');
const image = Joi.string().pattern(IMAGE_PATTERN).max(500).allow('');
const cta = Joi.object({ label: Joi.string().max(60).allow(''), link });
const eyebrow = Joi.string().max(60).allow(''); // small label shown above the title

// One schema per homepage section type. New type = add a schema here + a renderer on the frontend.
const schemas = {
  hero: Joi.object({ images: Joi.array().items(image).max(8).default([]), cta, secondaryCta: cta, tertiaryCta: cta, align: Joi.string().valid('left', 'center').default('left'), eyebrow, highlight: Joi.string().max(80).allow('') }),
  text: Joi.object({ eyebrow, body: Joi.string().max(10000).allow('').default(''), align: Joi.string().valid('left', 'center').default('left') }),
  banner: Joi.object({ image, text: Joi.string().max(300).allow(''), cta }),
  cards: Joi.object({
    eyebrow,
    columns: Joi.number().valid(2, 3, 4).default(3),
    items: Joi.array().max(24).items(Joi.object({ image, title: Joi.string().max(120).required(), description: Joi.string().max(500).allow(''), link })).default([]),
  }),
  cta: Joi.object({ eyebrow, text: Joi.string().max(300).allow(''), button: cta }),
  // Auto-pulled published content (featured destinations, regions or a culture category).
  content: Joi.object({
    eyebrow,
    source: Joi.string().valid('destinations', 'regions', 'culture').default('destinations'),
    category: Joi.string().pattern(/^[a-z0-9-]+$/).max(80).allow(''),
    featuredOnly: Joi.boolean().default(true), limit: Joi.number().integer().min(1).max(12).default(6), cta,
  }),
};

exports.validateConfig = (type, config = {}) => {
  const { value, error } = schemas[type].validate(config, { abortEarly: false, stripUnknown: true });
  if (error) throw ApiError.badRequest('Invalid section config', error.details.map((d) => ({ field: `config.${d.path.join('.')}`, message: d.message })));
  return value;
};
