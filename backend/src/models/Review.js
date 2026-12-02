const { Schema, model } = require('mongoose');

// Reviews are tied to a real, completed stay or tour (verified), one per user per target.
const schema = new Schema({
  targetType: { type: String, enum: ['property', 'agency'], required: true },
  target: { type: Schema.Types.ObjectId, required: true },
  author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, trim: true, maxlength: 1500, default: '' },
  status: { type: String, enum: ['published', 'hidden'], default: 'published' },
  moderationNote: { type: String, default: '' },
}, { timestamps: true });
schema.index({ targetType: 1, target: 1, author: 1 }, { unique: true });
schema.index({ targetType: 1, target: 1, status: 1, createdAt: -1 });

module.exports = model('Review', schema);
