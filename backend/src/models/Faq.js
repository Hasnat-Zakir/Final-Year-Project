const { Schema, model } = require('mongoose');

const schema = new Schema({
  question: { type: String, required: true, trim: true, maxlength: 250 },
  slug: { type: String, required: true, unique: true, lowercase: true },
  answer: { type: String, required: true, maxlength: 5000 }, // sanitized HTML
  group: { type: String, trim: true, maxlength: 60, default: 'General' },
  order: { type: Number, default: 0 },
  featured: { type: Boolean, default: false },
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  publishedAt: Date,
}, { timestamps: true });
schema.index({ question: 'text', answer: 'text' });
schema.index({ status: 1, group: 1, order: 1 });

module.exports = model('Faq', schema);
