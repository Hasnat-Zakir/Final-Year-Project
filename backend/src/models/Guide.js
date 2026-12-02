const { Schema, model } = require('mongoose');

const guideSchema = new Schema({
  agency: { type: Schema.Types.ObjectId, ref: 'Agency', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  phone: { type: String, trim: true, maxlength: 20, default: '' },
  languages: { type: [String], default: [] },
  experienceYears: { type: Number, min: 0, max: 60, default: 0 },
  bio: { type: String, trim: true, maxlength: 600, default: '' },
  active: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = model('Guide', guideSchema);
