const { Schema, model } = require('mongoose');

// Platform payment accounts, edited by an administrator (no code changes needed).
// One document per method type; no card data, PINs or OTPs are ever stored.
const methodSchema = new Schema({
  type: { type: String, enum: ['easypaisa', 'jazzcash', 'bank_transfer'], required: true, unique: true },
  enabled: { type: Boolean, default: false },
  accountTitle: { type: String, trim: true, maxlength: 100, default: '' },
  accountNumber: { type: String, trim: true, maxlength: 40, default: '' }, // mobile number (wallets) or bank account number
  bankName: { type: String, trim: true, maxlength: 100, default: '' },
  iban: { type: String, trim: true, uppercase: true, maxlength: 34, default: '' },
  branch: { type: String, trim: true, maxlength: 150, default: '' },
  instructions: { type: String, trim: true, maxlength: 1500, default: '' },
  qrImage: { type: String, default: '' },
}, { timestamps: true });

module.exports = model('PaymentMethod', methodSchema);
