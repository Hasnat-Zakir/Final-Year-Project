const Joi = require('joi');

const password = Joi.string().min(8).max(72).pattern(/[A-Za-z]/).pattern(/\d/)
  .messages({ 'string.pattern.base': 'Password must contain letters and numbers' });
const email = Joi.string().email().max(120).required()
  .messages({ 'string.email': 'Wrong email address. Please check it and try again.', 'string.empty': 'Email is required', 'any.required': 'Email is required' });

exports.register = { body: Joi.object({
  name: Joi.string().trim().min(2).max(80).required(), email, password: password.required(),
  phone: Joi.string().trim().max(20),
  role: Joi.string().valid('tourist', 'agency', 'hotel_owner').default('tourist'),
}) };
exports.login = { body: Joi.object({ email, password: Joi.string().required() }) };
exports.forgot = { body: Joi.object({ email }) };
exports.reset = { body: Joi.object({ token: Joi.string().hex().length(64).required(), password: password.required() }) };
exports.changePassword = { body: Joi.object({ currentPassword: Joi.string().required(), newPassword: password.required() }) };
exports.profile = { body: Joi.object({
  name: Joi.string().trim().min(2).max(80), phone: Joi.string().trim().max(20).allow(''),
  avatar: Joi.string().uri().max(500).allow(''),
  emergencyContact: Joi.object({ name: Joi.string().trim().max(80).allow(''), phone: Joi.string().trim().max(20).allow('') }),
}).min(1) };
