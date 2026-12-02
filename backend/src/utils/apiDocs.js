// Builds an OpenAPI 3 document by walking the real Express router, so the docs cannot drift from the code:
// - paths/methods come from the routes themselves
// - request schemas come from the Joi validators attached by middlewares/validate
// - auth requirements come from the authenticate/authorize/can middleware
const toSchema = (d) => {
  if (!d) return {};
  const s = {};
  const rules = d.rules || [];
  const rule = (name) => rules.find((r) => r.name === name)?.args;
  const has = (name) => rules.some((r) => r.name === name); // flag-style rules (integer, email...) carry no args
  switch (d.type) {
    case 'object': {
      s.type = 'object';
      s.properties = {};
      const required = [];
      for (const [k, v] of Object.entries(d.keys || {})) {
        s.properties[k] = toSchema(v);
        if (v.flags?.presence === 'required') required.push(k);
      }
      if (required.length) s.required = required;
      break;
    }
    case 'array': s.type = 'array'; s.items = d.items?.length === 1 ? toSchema(d.items[0]) : {}; break;
    case 'number': s.type = has('integer') ? 'integer' : 'number'; break;
    case 'boolean': s.type = 'boolean'; break;
    case 'date': s.type = 'string'; s.format = 'date-time'; break;
    case 'string': {
      s.type = 'string';
      if (has('email')) s.format = 'email';
      if (has('uri')) s.format = 'uri';
      if (has('hex')) s.pattern = '^[0-9a-fA-F]*$';
      if (rule('min')?.limit !== undefined) s.minLength = rule('min').limit;
      if (rule('max')?.limit !== undefined) s.maxLength = rule('max').limit;
      if (rule('length')?.limit !== undefined) { s.minLength = rule('length').limit; s.maxLength = rule('length').limit; }
      break;
    }
    default: break;
  }
  if (d.type === 'number') {
    if (rule('min')?.limit !== undefined) s.minimum = rule('min').limit;
    if (rule('max')?.limit !== undefined) s.maximum = rule('max').limit;
  }
  if (d.flags?.only && d.allow?.length) s.enum = d.allow;
  if (d.flags?.default !== undefined && typeof d.flags.default !== 'object') s.default = d.flags.default;
  return s;
};

const describe = (joiSchema) => { try { return joiSchema.describe(); } catch { return null; } };

function operation(method, fullPath, handlers) {
  const op = { tags: [fullPath.split('/')[1] || 'root'], summary: `${method.toUpperCase()} ${fullPath}`, parameters: [], responses: { 200: { description: 'Success' } } };
  const security = {};
  for (const h of handlers) {
    if (h.docs?.auth) security.auth = true;
    if (h.docs?.roles) security.roles = h.docs.roles;
    if (h.docs?.perms) security.perms = h.docs.perms;
    if (h.name === 'multerMiddleware') op.requestBody = { content: { 'multipart/form-data': { schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } } } };
    if (!h.schemas) continue;
    for (const [part, where] of [['params', 'path'], ['query', 'query']]) {
      const d = h.schemas[part] && describe(h.schemas[part]);
      for (const [k, v] of Object.entries(d?.keys || {})) op.parameters.push({ name: k, in: where, required: where === 'path' || v.flags?.presence === 'required', schema: toSchema(v) });
    }
    const body = h.schemas.body && describe(h.schemas.body);
    if (body) {
      const schema = toSchema(body);
      const existing = op.requestBody?.content?.['multipart/form-data'];
      if (existing) Object.assign(existing.schema.properties, schema.properties);
      else op.requestBody = { required: true, content: { 'application/json': { schema } } };
    }
  }
  if (security.auth) {
    op.security = [{ bearerAuth: [] }];
    op.responses[401] = { description: 'Authentication required' };
    op.responses[403] = { description: 'Not permitted' };
    const bits = [];
    if (security.roles) bits.push(`roles: ${security.roles.join(', ')}`);
    if (security.perms) bits.push(`permissions: ${security.perms.join(' or ')}`);
    op.description = bits.length ? `Requires ${bits.join('; ')}` : 'Requires a signed-in user';
    op['x-access'] = { roles: security.roles || null, permissions: security.perms || null };
  } else op['x-access'] = 'public';
  if (op.parameters.some((p) => p.in === 'query' || p.in === 'path') || op.requestBody) op.responses[400] = { description: 'Validation failed' };
  return op;
}

function build(root, { title = 'Gilgit-Baltistan Tourism API', version = '1.0.0', basePath = '/api/v1' } = {}) {
  const paths = {};
  const add = (prefix, layer) => {
    if (!layer.route) return;
    const fullPath = (prefix + layer.route.path).replace(/\/+$/, '') || '/';
    const oaPath = fullPath.replace(/:(\w+)/g, '{$1}');
    for (const method of Object.keys(layer.route.methods)) {
      (paths[oaPath] ??= {})[method] = operation(method, fullPath, layer.route.stack.map((s) => s.handle));
    }
  };
  for (const layer of root.stack) {
    if (layer.route) add('', layer);
    else if (layer.handle?.stack) for (const sub of layer.handle.stack) add(layer.rawPath === '/' ? '' : layer.rawPath, sub);
  }
  return {
    openapi: '3.0.3',
    info: { title, version, description: 'Generated from the live route table. Responses use { success, data, meta } envelopes; errors use { success: false, message, details }.' },
    servers: [{ url: basePath }],
    paths,
    components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  };
}

module.exports = { build, toSchema };
