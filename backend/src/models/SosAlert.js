const { Schema, model } = require('mongoose');

// An emergency alert raised deliberately by a traveller. Location is attached only if the traveller sends it with the alert.
const schema = new Schema({
  trip: { type: Schema.Types.ObjectId, ref: 'Trip', required: true, index: true },
  agency: { type: Schema.Types.ObjectId, ref: 'Agency', required: true, index: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  message: { type: String, trim: true, maxlength: 500, default: '' },
  lat: Number,
  lng: Number,
  status: { type: String, enum: ['open', 'acknowledged', 'resolved'], default: 'open' },
  handledBy: { type: Schema.Types.ObjectId, ref: 'User' },
  handledAt: Date,
}, { timestamps: true });
schema.index({ agency: 1, status: 1, createdAt: -1 });
schema.index({ user: 1, trip: 1, status: 1 });

module.exports = model('SosAlert', schema);
