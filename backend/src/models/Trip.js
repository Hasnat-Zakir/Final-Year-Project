const { Schema, model } = require('mongoose');

// One trip per tour package departure. Created when the first booking is confirmed; every confirmed
// tourist on that package shares this Trip ID. Guides/vehicles and live tracking are added in Phase 9.
const tripSchema = new Schema({
  tripId: { type: String, required: true, unique: true },
  package: { type: Schema.Types.ObjectId, ref: 'TourPackage', required: true, unique: true },
  agency: { type: Schema.Types.ObjectId, ref: 'Agency', required: true, index: true },
  status: { type: String, enum: ['scheduled', 'active', 'completed', 'cancelled'], default: 'scheduled' },
  guides: [{ type: Schema.Types.ObjectId, ref: 'Guide' }],
  vehicles: [{ type: Schema.Types.ObjectId, ref: 'Vehicle' }],
}, { timestamps: true });

module.exports = model('Trip', tripSchema);
