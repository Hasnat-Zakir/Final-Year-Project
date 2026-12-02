const { Schema, model } = require('mongoose');

// Latest position only (no movement history is kept). Expires automatically 30 minutes after the last update.
const schema = new Schema({
  trip: { type: Schema.Types.ObjectId, ref: 'Trip', required: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  kind: { type: String, enum: ['leader', 'tourist'], required: true },
  name: { type: String, required: true },
  lat: { type: Number, required: true },
  lng: { type: Number, required: true },
  accuracy: { type: Number },
  updatedAt: { type: Date, default: Date.now, expires: 1800 },
});
schema.index({ trip: 1, user: 1 }, { unique: true });

module.exports = model('LiveLocation', schema);
