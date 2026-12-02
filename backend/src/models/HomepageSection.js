const { Schema, model } = require('mongoose');

const SECTION_TYPES = ['hero', 'text', 'banner', 'cards', 'cta', 'content'];

const sectionSchema = new Schema({
  type: { type: String, enum: SECTION_TYPES, required: true },
  title: { type: String, trim: true, maxlength: 160, default: '' },
  subtitle: { type: String, trim: true, maxlength: 400, default: '' },
  enabled: { type: Boolean, default: true },
  order: { type: Number, default: 0, index: true },
  config: { type: Schema.Types.Mixed, default: {} },
}, { timestamps: true, minimize: false });

module.exports = model('HomepageSection', sectionSchema);
module.exports.SECTION_TYPES = SECTION_TYPES;
