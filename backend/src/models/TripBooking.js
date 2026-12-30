const { Schema, model } = require('mongoose');

// A booking request for a whole planner trip. The only confirmation needed is the administrator's: the trip is
// "pending" until an admin confirms (the tourist is then told the trip is booked) or rejects it.
// Hotels, transport and the rest are the traveller's plan and estimates; they are not booked through the site.
const staySchema = new Schema({
  firstNight: { type: Number, required: true }, lastNight: { type: Number, required: true }, // 1-based night numbers of the trip
  checkIn: { type: Date, required: true }, checkOut: { type: Date, required: true },
  property: { type: Schema.Types.ObjectId, ref: 'Property', required: true },
  propertyName: { type: String, required: true },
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
  status: { type: String, enum: ['pending', 'confirmed', 'rejected', 'cancelled'], default: 'pending', index: true },
  // Proof of payment the tourist sent before requesting: which account was used, the transaction ID and a screenshot.
  payment: {
    amount: Number, // the 20% advance the tourist was asked to send
    method: String, transactionRef: { type: String, trim: true, maxlength: 40 },
    accountSnapshot: { accountTitle: String, accountNumber: String, bankName: String, iban: String, _id: false },
    receipt: { key: String, mimeType: String, size: Number, _id: false },
  },
  adminNote: { type: String, trim: true, maxlength: 500, default: '' },
  decidedBy: { type: Schema.Types.ObjectId, ref: 'User' }, decidedAt: Date,
  cancelledAt: Date,
}, { timestamps: true });

tripBookingSchema.index({ user: 1, clientToken: 1 }, { unique: true });
tripBookingSchema.index({ createdAt: -1 });

module.exports = model('TripBooking', tripBookingSchema);
