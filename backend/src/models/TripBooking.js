const { Schema, model } = require('mongoose');

// A booking request for a whole planner trip. Hotels are ordinary RoomBooking requests (so owners use their existing
// screens); this record ties them together and keeps a snapshot of what the traveller was shown. The overall status is
// derived from the hotel requests when read, so it can never go out of date.
const staySchema = new Schema({
  firstNight: { type: Number, required: true }, lastNight: { type: Number, required: true }, // 1-based night numbers of the trip
  checkIn: { type: Date, required: true }, checkOut: { type: Date, required: true },
  property: { type: Schema.Types.ObjectId, ref: 'Property', required: true },
  propertyName: { type: String, required: true },
  roomBooking: { type: Schema.Types.ObjectId, ref: 'RoomBooking', required: true },
  history: { type: [{ propertyName: String, status: String, at: { type: Date, default: Date.now }, _id: false }], default: [] }, // hotels replaced earlier
}, { _id: false });

const tripBookingSchema = new Schema({
  reference: { type: String, required: true, unique: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  clientToken: { type: String, required: true, maxlength: 64 }, // stops a double submit creating two bookings
  routeName: { type: String, required: true }, routeSlug: { type: String, required: true },
  style: { type: String, required: true }, styleLabel: { type: String, required: true },
  arrival: { type: String, default: 'none' },
  startDate: { type: Date, required: true }, endDate: { type: Date, required: true },
  travellers: { type: Number, required: true, min: 1, max: 50 }, rooms: { type: Number, required: true, min: 1 },
  phone: { type: String, required: true, trim: true, maxlength: 20 },
  note: { type: String, trim: true, maxlength: 500, default: '' },
  days: [{ title: String, km: Number, note: String, destinations: [String], _id: false }],
  lines: [{ key: String, label: String, amount: Number, note: String, estimate: Boolean, _id: false }], // snapshot of the server-calculated costs
  buffer: { type: Number, default: 0 }, total: { type: Number, required: true },
  stays: { type: [staySchema], default: [] },
  cancelledAt: Date,
}, { timestamps: true });

tripBookingSchema.index({ user: 1, clientToken: 1 }, { unique: true });
tripBookingSchema.index({ createdAt: -1 });

module.exports = model('TripBooking', tripBookingSchema);
