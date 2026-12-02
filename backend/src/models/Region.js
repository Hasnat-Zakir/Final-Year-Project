const { Schema, model } = require('mongoose');

const regionSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  slug: { type: String, required: true, unique: true, lowercase: true },
  summary: { type: String, trim: true, maxlength: 400, default: '' },
  description: { type: String, default: '' },
  image: { type: String, default: '' },
  images: { type: [String], default: [] },
  languages: { type: [String], default: [] },
  location: { type: { type: String, enum: ['Point'] }, coordinates: { type: [Number] } },
  order: { type: Number, default: 0 },
  featured: { type: Boolean, default: false },
  needsReview: { type: Boolean, default: true }, // content not yet verified by an editor
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
}, { timestamps: true });

regionSchema.index({ name: 'text', summary: 'text' });
regionSchema.index({ status: 1, order: 1 });

module.exports = model('Region', regionSchema);
