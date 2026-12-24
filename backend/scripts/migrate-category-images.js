// One-off: copies each culture category's single `image` into the new `images` list.
require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const C = require('../src/models/CulturalCategory');
(async () => {
  await connectDB();
  for (const c of await C.find()) {
    if (c.image && !c.images.length) { c.images = [c.image]; await c.save(); console.log('updated', c.slug); }
  }
  await mongoose.disconnect();
})();
