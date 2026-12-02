const { Schema, model } = require('mongoose');

const mediaSchema = new Schema({
  url: { type: String, required: true },
  key: { type: String, required: true }, // storage identifier (file name or Cloudinary public id)
  storage: { type: String, enum: ['local', 'cloudinary'], required: true },
  filename: String,
  mimeType: String,
  size: Number,
  width: Number,
  height: Number,
  alt: { type: String, trim: true, maxlength: 300, default: '' },
  category: { type: String, trim: true, lowercase: true, maxlength: 40, default: 'general', index: true },
  uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

mediaSchema.index({ alt: 'text', filename: 'text' });

module.exports = model('Media', mediaSchema);
