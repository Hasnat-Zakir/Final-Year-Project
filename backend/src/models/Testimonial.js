const { Schema, model } = require('mongoose');

// Curated by administrators from real traveller feedback (not user-submitted; see Reviews for that).
const schema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  slug: { type: String, required: true, unique: true, lowercase: true },
  location: { type: String, trim: true, maxlength: 80, default: '' },
  quote: { type: String, required: true, trim: true, maxlength: 800 },
  rating: { type: Number, min: 1, max: 5 },
  image: { type: String, default: '' },
  order: { type: Number, default: 0 },
  featured: { type: Boolean, default: false },
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  publishedAt: Date,
}, { timestamps: true });
schema.index({ name: 'text', quote: 'text' });
schema.index({ status: 1, order: 1 });

module.exports = model('Testimonial', schema);
