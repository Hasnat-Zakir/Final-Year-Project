const { Schema, model } = require('mongoose');
const { PROPERTY_TYPES, FACILITIES } = require('../constants/accommodation');

// Hotels, resorts, guest houses, cottages and campsites share one collection, distinguished by `type`.
const propertySchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, unique: true, lowercase: true },
  type: { type: String, enum: PROPERTY_TYPES, required: true },
  region: { type: Schema.Types.ObjectId, ref: 'Region', required: true },
  summary: { type: String, trim: true, maxlength: 400, default: '' },
  description: { type: String, default: '' },
  images: { type: [String], default: [] },
  address: { type: String, trim: true, maxlength: 300, default: '' },
  location: { type: { type: String, enum: ['Point'], required: true }, coordinates: { type: [Number], required: true } },
  contact: { phone: String, email: String, whatsapp: String, website: String },
  facilities: { type: [{ type: String, enum: FACILITIES }], default: [] },
  priceFrom: { type: Number, default: null }, // lowest active room price; maintained by roomService
  rating: { avg: { type: Number, default: 0 }, count: { type: Number, default: 0 } }, // filled by the reviews module
  // Owner controls publication; an admin must approve before the listing is public.
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  verification: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  rejectionReason: { type: String, default: '' },
}, { timestamps: true });

propertySchema.index({ location: '2dsphere' });
propertySchema.index({ name: 'text', summary: 'text', address: 'text' });
propertySchema.index({ status: 1, verification: 1, region: 1, type: 1, priceFrom: 1 });

module.exports = model('Property', propertySchema);
