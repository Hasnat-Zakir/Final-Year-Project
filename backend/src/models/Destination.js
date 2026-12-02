const { Schema, model } = require('mongoose');

const CATEGORIES = ['valley', 'lake', 'fort', 'pass', 'national_park', 'waterfall', 'peak', 'meadow', 'village', 'museum', 'viewpoint', 'resort', 'other'];
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

const destinationSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, unique: true, lowercase: true },
  region: { type: Schema.Types.ObjectId, ref: 'Region', required: true },
  category: { type: String, enum: CATEGORIES, required: true },
  summary: { type: String, trim: true, maxlength: 400, default: '' },
  description: { type: String, default: '' },
  images: { type: [String], default: [] },
  location: { type: { type: String, enum: ['Point'], required: true }, coordinates: { type: [Number], required: true } },
  bestSeason: { type: [{ type: String, enum: SEASONS }], default: [] },
  visitDuration: { type: String, trim: true, maxlength: 80, default: '' },
  accessibility: { type: String, trim: true, maxlength: 600, default: '' },
  nearby: [{ type: Schema.Types.ObjectId, ref: 'Destination' }],
  culturalSignificance: { type: String, default: '' },
  featured: { type: Boolean, default: false },
  needsReview: { type: Boolean, default: true },
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  publishedAt: Date,
}, { timestamps: true });

destinationSchema.index({ location: '2dsphere' });
destinationSchema.index({ name: 'text', summary: 'text', description: 'text' });
destinationSchema.index({ status: 1, region: 1, category: 1 });
destinationSchema.index({ status: 1, featured: 1 });

module.exports = model('Destination', destinationSchema);
module.exports.CATEGORIES = CATEGORIES;
module.exports.SEASONS = SEASONS;
