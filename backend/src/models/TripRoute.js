const { Schema, model } = require('mongoose');

// A ready-made itinerary managed by admins. The budget planner prices it with live stay prices and the rates in PlannerSettings.
const INTERESTS = ['lakes', 'heritage', 'culture', 'trekking', 'nature', 'adventure', 'family', 'photography'];

const tripRouteSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, unique: true, lowercase: true },
  summary: { type: String, trim: true, maxlength: 400, default: '' },
  startPoint: { type: String, trim: true, maxlength: 80, default: 'Gilgit' }, // where day 1 starts
  interests: { type: [{ type: String, enum: INTERESTS }], default: [] },
  bestMonths: { type: String, trim: true, maxlength: 80, default: '' },
  images: { type: [String], default: [] },
  days: {
    type: [{
      title: { type: String, trim: true, maxlength: 100, required: true },
      destinations: [{ type: Schema.Types.ObjectId, ref: 'Destination' }],
      km: { type: Number, min: 0, max: 1000, default: 0 }, // driving that day, used for transport cost
      extraCost: { type: Number, min: 0, max: 1000000, default: 0 }, // per group, e.g. jeep hire or boat ride
      note: { type: String, trim: true, maxlength: 400, default: '' },
      _id: false,
    }],
    default: [],
  },
  order: { type: Number, default: 0 },
  featured: { type: Boolean, default: false },
  needsReview: { type: Boolean, default: false },
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  publishedAt: Date,
}, { timestamps: true });

tripRouteSchema.index({ status: 1, order: 1 });

module.exports = model('TripRoute', tripRouteSchema);
module.exports.INTERESTS = INTERESTS;
