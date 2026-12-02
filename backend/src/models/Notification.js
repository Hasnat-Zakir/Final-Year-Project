const { Schema, model } = require('mongoose');

const schema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, required: true, maxlength: 40 },
  title: { type: String, required: true, maxlength: 120 },
  message: { type: String, default: '', maxlength: 400 },
  link: { type: String, default: '', maxlength: 200 },
  readAt: Date,
}, { timestamps: true });
schema.index({ user: 1, createdAt: -1 });
schema.index({ user: 1, readAt: 1 });
schema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 86400 }); // auto-clean after 90 days

module.exports = model('Notification', schema);
