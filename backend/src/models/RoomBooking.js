const { Schema, model } = require('mongoose');

const roomBookingSchema = new Schema({
  room: { type: Schema.Types.ObjectId, ref: 'Room', required: true },
  property: { type: Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
  guest: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  checkIn: { type: Date, required: true },   // UTC midnight
  checkOut: { type: Date, required: true },  // UTC midnight (night of checkOut is not booked)
  nights: { type: Number, required: true },
  units: { type: Number, required: true, min: 1 },
  guests: { type: Number, required: true, min: 1 },
  pricePerNight: { type: Number, required: true }, // snapshot at request time
  totalPrice: { type: Number, required: true },
  phone: { type: String, trim: true, maxlength: 20 },
  guestNote: { type: String, trim: true, maxlength: 500, default: '' },
  ownerNote: { type: String, trim: true, maxlength: 500, default: '' },
  status: { type: String, enum: ['requested', 'accepted', 'rejected', 'cancelled'], default: 'requested', index: true },
  reserved: { type: Boolean, default: false }, // true while inventory is held
}, { timestamps: true });

roomBookingSchema.index({ property: 1, status: 1, createdAt: -1 });

module.exports = model('RoomBooking', roomBookingSchema);
