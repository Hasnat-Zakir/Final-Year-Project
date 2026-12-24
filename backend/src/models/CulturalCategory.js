const { Schema, model } = require('mongoose');

const categorySchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  slug: { type: String, required: true, unique: true, lowercase: true },
  description: { type: String, trim: true, maxlength: 600, default: '' },
  image: { type: String, default: '' }, // cover (kept for older records); `images` is the full set, first is the cover
  images: { type: [String], default: [] },
  order: { type: Number, default: 0 },
  status: { type: String, enum: ['draft', 'published'], default: 'published' },
}, { timestamps: true });

categorySchema.index({ status: 1, order: 1 });

module.exports = model('CulturalCategory', categorySchema);
