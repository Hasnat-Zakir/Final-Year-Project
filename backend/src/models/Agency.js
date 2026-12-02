const { Schema, model } = require('mongoose');
const { AGENCY_SERVICES } = require('../constants/agency');

const agencySchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true }, // one agency per account
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, unique: true, lowercase: true },
  logo: { type: String, default: '' },
  summary: { type: String, trim: true, maxlength: 400, default: '' },
  description: { type: String, default: '' },
  contact: { phone: String, email: String, whatsapp: String, website: String },
  address: { type: String, trim: true, maxlength: 300, default: '' },
  region: { type: Schema.Types.ObjectId, ref: 'Region' },
  services: { type: [{ type: String, enum: AGENCY_SERVICES }], default: [] },
  licenseNumber: { type: String, trim: true, maxlength: 60, default: '' },
  // Verification documents live in private storage and are only streamed to the owner or a moderator.
  documents: { type: [{ name: { type: String, maxlength: 80 }, key: String, mimeType: String, size: Number, uploadedAt: { type: Date, default: Date.now } }], default: [] },
  rating: { avg: { type: Number, default: 0 }, count: { type: Number, default: 0 } }, // filled by the reviews module
  // Only an admin can approve. Approved == "verified"; only verified agencies are public and may publish packages.
  verification: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  rejectionReason: { type: String, default: '' },
  verifiedAt: Date,
}, { timestamps: true });

agencySchema.index({ name: 'text', summary: 'text' });

module.exports = model('Agency', agencySchema);
