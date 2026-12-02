const { Schema, model } = require('mongoose');

// A tourist's explicit, revocable permission to share live location with the agency for one trip.
const schema = new Schema({
  trip: { type: Schema.Types.ObjectId, ref: 'Trip', required: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  granted: { type: Boolean, default: false },
}, { timestamps: true });
schema.index({ trip: 1, user: 1 }, { unique: true });

module.exports = model('TripConsent', schema);
