const { Schema, model } = require('mongoose');

const bookingSchema = new Schema({
  package: { type: Schema.Types.ObjectId, ref: 'TourPackage', required: true, index: true },
  agency: { type: Schema.Types.ObjectId, ref: 'Agency', required: true, index: true },
  tourist: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  seats: { type: Number, required: true, min: 1, max: 20 },
  travellers: { type: [{ name: { type: String, trim: true, maxlength: 80 }, age: { type: Number, min: 0, max: 120 }, _id: false }], default: [] },
  phone: { type: String, trim: true, maxlength: 20, required: true },
  note: { type: String, trim: true, maxlength: 500, default: '' },
  agencyNote: { type: String, trim: true, maxlength: 500, default: '' },
  pricePerPerson: { type: Number, required: true }, // snapshot at request time
  totalAmount: { type: Number, required: true },
  status: { type: String, enum: ['requested', 'accepted', 'confirmed', 'rejected', 'cancelled', 'completed'], default: 'requested', index: true },
  paymentStatus: { type: String, enum: ['unpaid', 'pending_verification', 'verified', 'rejected', 'refunded'], default: 'unpaid', index: true },
  seatsHeld: { type: Boolean, default: false }, // true while seats are deducted from the package
  acceptedAt: Date,
  paymentDeadline: Date,
  trip: { type: Schema.Types.ObjectId, ref: 'Trip' },
  tripId: { type: String, index: true, sparse: true }, // issued on confirmation
  cancelledBy: { type: String, enum: ['tourist', 'agency', 'system'] },
}, { timestamps: true });

bookingSchema.index({ tourist: 1, package: 1, status: 1 });
bookingSchema.index({ status: 1, paymentStatus: 1, paymentDeadline: 1 });

module.exports = model('Booking', bookingSchema);
