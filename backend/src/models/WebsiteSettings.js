const { Schema, model } = require('mongoose');

const settingsSchema = new Schema({
  key: { type: String, default: 'main', unique: true }, // singleton
  siteName: { type: String, required: true, trim: true, maxlength: 120 },
  slogan: { type: String, trim: true, maxlength: 200, default: '' },
  description: { type: String, trim: true, maxlength: 500, default: '' },
  logo: { type: String, default: '' },
  favicon: { type: String, default: '' },
  colors: { primary: { type: String, default: '#14243A' }, secondary: { type: String, default: '#265E86' } },
  contact: { email: String, phones: [String], address: String, mapLink: String, hours: String },
  social: { facebook: String, instagram: String, twitter: String, youtube: String, whatsapp: String },
  footer: { text: String, links: [{ label: String, path: String, _id: false }] },
  nav: [{ label: String, path: String, order: Number, visible: { type: Boolean, default: true }, group: { type: String, default: '' }, _id: false }], // same group = one dropdown
  seo: { title: String, description: String, keywords: String, ogImage: String },
}, { timestamps: true });

module.exports = model('WebsiteSettings', settingsSchema);
