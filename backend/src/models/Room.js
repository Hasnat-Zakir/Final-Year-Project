const { Schema, model } = require('mongoose');
const { ROOM_TYPES } = require('../constants/accommodation');

const roomSchema = new Schema({
  property: { type: Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  type: { type: String, enum: ROOM_TYPES, required: true },
  description: { type: String, trim: true, maxlength: 1000, default: '' },
  images: { type: [String], default: [] },
  capacity: { type: Number, required: true, min: 1, max: 20 }, // guests per unit
  pricePerNight: { type: Number, required: true, min: 0 },      // PKR
  totalUnits: { type: Number, required: true, min: 1, max: 500 },
  amenities: { type: [String], default: [] },
  active: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = model('Room', roomSchema);
