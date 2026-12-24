const { Schema, model } = require('mongoose');

// Any extra point an admin wants on the public map: hotels, resorts, hiking areas, natural areas, campsites, services...
// (Destinations and verified hotel listings already appear on the map on their own.)
const KINDS = ['hotel', 'resort', 'guesthouse', 'campsite', 'hiking', 'natural_area', 'viewpoint', 'lake', 'glacier',
  'restaurant', 'market', 'mosque', 'hospital', 'fuel', 'atm', 'transport', 'attraction', 'other'];

const mapPlaceSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, unique: true, lowercase: true },
  kind: { type: String, enum: KINDS, required: true },
  region: { type: Schema.Types.ObjectId, ref: 'Region', required: true },
  summary: { type: String, trim: true, maxlength: 400, default: '' },
  description: { type: String, default: '' },
  images: { type: [String], default: [] },
  location: { type: { type: String, enum: ['Point'], required: true }, coordinates: { type: [Number], required: true } },
  phone: { type: String, trim: true, maxlength: 40, default: '' },
  website: { type: String, trim: true, maxlength: 300, default: '' },
  featured: { type: Boolean, default: false },
  needsReview: { type: Boolean, default: false },
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  publishedAt: Date,
}, { timestamps: true });

mapPlaceSchema.index({ location: '2dsphere' });
mapPlaceSchema.index({ name: 'text', summary: 'text' });
mapPlaceSchema.index({ status: 1, kind: 1, region: 1 });

module.exports = model('MapPlace', mapPlaceSchema);
module.exports.KINDS = KINDS;
