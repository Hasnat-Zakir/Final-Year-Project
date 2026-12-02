const { Schema, model } = require('mongoose');

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: Schema.Types.ObjectId, ref: 'Role', required: true, index: true },
  status: { type: String, enum: ['active', 'suspended'], default: 'active', index: true },
  phone: { type: String, trim: true },
  avatar: { type: String },
  emergencyContact: { name: String, phone: String },
  refreshTokens: { type: [{ hash: String, expiresAt: Date }], select: false, default: [] },
  resetToken: { type: { hash: String, expiresAt: Date, _id: false }, select: false },
}, { timestamps: true });

userSchema.index({ name: 'text', email: 'text' });

userSchema.set('toJSON', { transform: (doc, ret) => { delete ret.passwordHash; delete ret.refreshTokens; delete ret.resetToken; delete ret.__v; return ret; } });

module.exports = model('User', userSchema);
