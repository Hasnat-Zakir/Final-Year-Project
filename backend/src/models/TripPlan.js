const { Schema, model } = require('mongoose');

// A traveller's private day-by-day itinerary built from published destinations.
const schema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  startDate: Date,
  travellers: { type: Number, min: 1, max: 50, default: 1 },
  notes: { type: String, trim: true, maxlength: 2000, default: '' },
  days: [{
    title: { type: String, trim: true, maxlength: 100, default: '' },
    stops: [{ destination: { type: Schema.Types.ObjectId, ref: 'Destination', required: true }, note: { type: String, trim: true, maxlength: 300, default: '' }, _id: false }],
    stay: { type: Schema.Types.ObjectId, ref: 'Property', default: null }, // where the traveller sleeps that night
    _id: false,
  }],
}, { timestamps: true });

module.exports = model('TripPlan', schema);
