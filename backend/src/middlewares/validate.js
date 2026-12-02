const ApiError = require('../utils/ApiError');

// validate({ body, query, params }) with Joi schemas; replaces req parts with sanitized values.
module.exports = (schemas) => Object.assign((req, res, next) => {
  for (const part of ['params', 'query', 'body']) {
    if (!schemas[part]) continue;
    const { value, error } = schemas[part].validate(req[part], { abortEarly: false, stripUnknown: true });
    if (error) {
      return next(ApiError.badRequest('Validation failed', error.details.map((d) => ({ field: d.path.join('.'), message: d.message }))));
    }
    req[part] = value;
  }
  next();
}, { schemas }); // schemas are exposed so API docs are generated from the real validators
