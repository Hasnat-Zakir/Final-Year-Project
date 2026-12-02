const { Schema, model } = require('mongoose');
const { VEHICLE_TYPES } = require('../constants/agency');

const vehicleSchema = new Schema({
  agency: { type: Schema.Types.ObjectId, ref: 'Agency', required: true, index: true },
  type: { type: String, enum: VEHICLE_TYPES, required: true },
  plate: { type: String, required: true, trim: true, uppercase: true, maxlength: 20 },
  capacity: { type: Number, required: true, min: 1, max: 100 },
  driverName: { type: String, trim: true, maxlength: 80, default: '' },
  driverPhone: { type: String, trim: true, maxlength: 20, default: '' },
  active: { type: Boolean, default: true },
}, { timestamps: true });
vehicleSchema.index({ agency: 1, plate: 1 }, { unique: true });

module.exports = model('Vehicle', vehicleSchema);
