const { Schema, model } = require('mongoose');

const historySchema = new Schema({
  status: String,
  by: { type: Schema.Types.ObjectId, ref: 'User' },
  note: { type: String, default: '' },
  at: { type: Date, default: Date.now },
}, { _id: false });

const paymentSchema = new Schema({
  booking: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
  tourist: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  agency: { type: Schema.Types.ObjectId, ref: 'Agency', required: true, index: true },
  method: { type: String, enum: ['easypaisa', 'jazzcash', 'bank_transfer'], required: true },
  // Snapshot of the account shown to the tourist, so later settings changes never rewrite history.
  accountSnapshot: { accountTitle: String, accountNumber: String, bankName: String, iban: String },
  amount: { type: Number, required: true }, // PKR, set by the server from the booking total
  transactionRef: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
  receipt: { key: String, mimeType: String, size: Number }, // private file, never exposed as a URL
  status: { type: String, enum: ['pending_verification', 'verified', 'rejected', 'refunded'], default: 'pending_verification', index: true },
  reviewNote: { type: String, default: '' },
  verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  verifiedAt: Date,
  history: { type: [historySchema], default: [] },
  // `${method}:${transactionRef}` while the payment is not rejected. Unique+sparse => one transfer can back only one
  // live payment; unset on rejection so a corrected resubmission is possible.
  activeRef: { type: String, unique: true, sparse: true },
}, { timestamps: true });


module.exports = model('Payment', paymentSchema);
