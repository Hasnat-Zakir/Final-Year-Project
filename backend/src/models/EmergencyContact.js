const { Schema, model } = require('mongoose');

// Emergency numbers are entered and verified by administrators; nothing is hard-coded.
const schema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  slug: { type: String, required: true, unique: true, lowercase: true },
  phone: { type: String, required: true, trim: true, maxlength: 30 },
  description: { type: String, trim: true, maxlength: 300, default: '' },
  area: { type: String, trim: true, maxlength: 80, default: '' },
  order: { type: Number, default: 0 },
  featured: { type: Boolean, default: false },
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  publishedAt: Date,
}, { timestamps: true });
schema.index({ name: 'text', description: 'text', area: 'text' });
schema.index({ status: 1, order: 1 });

module.exports = model('EmergencyContact', schema);
