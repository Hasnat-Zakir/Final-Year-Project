const { Schema, model } = require('mongoose');

// A message a website visitor (or logged-in user) sent through the "Message us" box.
const schema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, trim: true, lowercase: true, maxlength: 120, default: '' },
  phone: { type: String, trim: true, maxlength: 20, default: '' },
  message: { type: String, required: true, trim: true, maxlength: 1500 },
  page: { type: String, trim: true, maxlength: 200, default: '' }, // where on the site it was sent from
  user: { type: Schema.Types.ObjectId, ref: 'User' },
  status: { type: String, enum: ['new', 'read', 'replied', 'archived'], default: 'new', index: true },
}, { timestamps: true });
schema.index({ createdAt: -1 });

module.exports = model('ContactMessage', schema);
