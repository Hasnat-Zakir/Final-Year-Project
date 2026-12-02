const { Schema, model } = require('mongoose');

const schema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  slug: { type: String, required: true, unique: true, lowercase: true },
  summary: { type: String, trim: true, maxlength: 400, default: '' },
  body: { type: String, default: '' }, // sanitized HTML
  image: { type: String, default: '' },
  tags: { type: [{ type: String, trim: true, lowercase: true, maxlength: 30 }], default: [] },
  authorName: { type: String, trim: true, maxlength: 80, default: '' },
  featured: { type: Boolean, default: false },
  needsReview: { type: Boolean, default: true },
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  publishedAt: Date,
}, { timestamps: true });
schema.index({ title: 'text', summary: 'text', body: 'text' });
schema.index({ status: 1, publishedAt: -1 });
schema.index({ status: 1, tags: 1 });

module.exports = model('BlogPost', schema);
