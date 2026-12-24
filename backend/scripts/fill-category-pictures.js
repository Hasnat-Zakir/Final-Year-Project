// Gives each culture category a slideshow made from the pictures of its own entries
// (only categories that have fewer than 2 pictures yet). node scripts/fill-category-pictures.js
require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const Cat = require('../src/models/CulturalCategory');
const Art = require('../src/models/CulturalArticle');
(async () => {
  await connectDB();
  for (const c of await Cat.find()) {
    if (c.images.length > 1) continue;
    const arts = await Art.find({ category: c._id, status: 'published' }).select('images').lean();
    const pics = [...new Set([...c.images, ...arts.flatMap((a) => a.images || [])])].slice(0, 8);
    if (pics.length > c.images.length) { c.images = pics; if (!c.image) c.image = pics[0]; await c.save(); console.log(c.slug, '->', pics.length, 'pictures'); }
  }
  await mongoose.disconnect();
})();
