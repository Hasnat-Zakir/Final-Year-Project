const { Schema, model } = require('mongoose');

// One collection for every cultural topic (food, clothing, festivals, history, personalities...).
// The category decides where it appears; `facts` holds type-specific details (ingredients, origin, ...).
const articleSchema = new Schema({
  category: { type: Schema.Types.ObjectId, ref: 'CulturalCategory', required: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  slug: { type: String, required: true, unique: true, lowercase: true },
  summary: { type: String, trim: true, maxlength: 400, default: '' },
  body: { type: String, default: '' }, // sanitized HTML
  images: { type: [String], default: [] },
  regions: [{ type: Schema.Types.ObjectId, ref: 'Region' }],
  communities: { type: [{ type: String, trim: true, lowercase: true, maxlength: 40 }], default: [] }, // e.g. shina, balti, burusho, wakhi
  facts: { type: [{ label: { type: String, maxlength: 60 }, value: { type: String, maxlength: 400 }, _id: false }], default: [] },
  location: { type: { type: String, enum: ['Point'] }, coordinates: { type: [Number] } }, // optional (historical places)
  sources: { type: String, trim: true, maxlength: 1000, default: '' }, // where the information was verified
  featured: { type: Boolean, default: false },
  needsReview: { type: Boolean, default: true },
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  publishedAt: Date,
}, { timestamps: true });

articleSchema.index({ title: 'text', summary: 'text', body: 'text' });
articleSchema.index({ status: 1, category: 1, featured: -1 });
articleSchema.index({ status: 1, regions: 1 });
articleSchema.index({ status: 1, communities: 1 });

module.exports = model('CulturalArticle', articleSchema);
