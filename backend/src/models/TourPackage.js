const { Schema, model } = require('mongoose');

const packageSchema = new Schema({
  agency: { type: Schema.Types.ObjectId, ref: 'Agency', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  slug: { type: String, required: true, unique: true, lowercase: true },
  summary: { type: String, trim: true, maxlength: 400, default: '' },
  description: { type: String, default: '' },
  images: { type: [String], default: [] },
  price: { type: Number, required: true, min: 0 }, // PKR per person
  durationDays: { type: Number, required: true, min: 1, max: 60 },
  destinations: [{ type: Schema.Types.ObjectId, ref: 'Destination' }],
  departureDate: { type: Date, required: true },
  returnDate: { type: Date, required: true },
  maxCapacity: { type: Number, required: true, min: 1, max: 500 },
  // Decremented atomically by the booking module; never edited directly by clients.
  availableSeats: { type: Number, required: true, min: 0 },
  included: { type: [String], default: [] },
  excluded: { type: [String], default: [] },
  itinerary: { type: [{ day: Number, title: { type: String, maxlength: 120 }, description: { type: String, maxlength: 2000 }, _id: false }], default: [] },
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
}, { timestamps: true });

packageSchema.index({ title: 'text', summary: 'text' });
packageSchema.index({ status: 1, departureDate: 1, price: 1 });
packageSchema.index({ destinations: 1 });

module.exports = model('TourPackage', packageSchema);
