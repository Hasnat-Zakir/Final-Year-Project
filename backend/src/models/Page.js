const { Schema, model } = require('mongoose');

const pageSchema = new Schema({
  slug: { type: String, required: true, unique: true, lowercase: true, match: /^[a-z0-9-]+$/ },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  body: { type: String, default: '' }, // HTML, sanitized by the xss whitelist on input
  status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
  seo: { description: String },
}, { timestamps: true });

module.exports = model('Page', pageSchema);
