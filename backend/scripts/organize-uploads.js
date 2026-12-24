// Moves already-uploaded images into folders named after what they show, e.g.
//   uploads/regions/hunza/attabad-lake/...   uploads/culture/languages/burushaski/...   uploads/stays/skardu/...
// Every page, listing and setting that uses an image is updated to the new address.
//   node scripts/organize-uploads.js --dry   (only show what would happen)
//   node scripts/organize-uploads.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const slugify = require('../src/utils/slugify');
// Load every model that can reference an image.
['Region', 'Destination', 'CulturalCategory', 'CulturalArticle', 'BlogPost', 'Testimonial', 'MapPlace', 'TripRoute', 'Property', 'Room', 'TourPackage',
  'Agency', 'PaymentMethod', 'HomepageSection', 'WebsiteSettings', 'Page', 'User', 'Media'].forEach((m) => require(`../src/models/${m}`));
const Media = mongoose.model('Media');
const media = require('../src/services/mediaService');
const { uploadDir } = require('../src/storage');

const dry = process.argv.includes('--dry');
const s = (x) => slugify(String(x || '')).slice(0, 60);

(async () => {
  await connectDB();
  const name = async (model, id) => (id ? (await mongoose.model(model).findById(id).select('name title').lean())?.name || '' : '');
  // Most specific owner first: a destination photo that is also used on its region's page belongs to the destination.
  const RULES = [
    ['Destination', async (d) => `regions/${s(await name('Region', d.region))}/${s(d.name)}`],
    ['CulturalArticle', async (d) => `culture/${s(await name('CulturalCategory', d.category))}/${s(d.title)}`],
    ['MapPlace', async (d) => `regions/${s(await name('Region', d.region))}/map-places/${s(d.name)}`],
    ['Region', async (d) => `regions/${s(d.name)}`],
    ['CulturalCategory', async (d) => `culture/${s(d.name)}`],
    ['BlogPost', async (d) => `blog/${s(d.title)}`],
    ['TripRoute', async (d) => `trip-routes/${s(d.name)}`],
    ['Property', async (d) => `stays/${s(await name('Region', d.region))}/${s(d.name)}`],
    ['Room', async (d) => `stays/rooms/${s(d.name)}`],
    ['TourPackage', async (d) => `tours/${s(d.title)}`],
    ['Agency', async (d) => `agencies/${s(d.name)}`],
    ['Testimonial', async () => 'testimonials'],
    ['PaymentMethod', async () => 'payment-methods'],
    ['Page', async (d) => `pages/${s(d.slug)}`],
    ['HomepageSection', async () => 'homepage'],
    ['WebsiteSettings', async () => 'site'],
  ];
  const docs = {};
  for (const [model] of RULES) docs[model] = await mongoose.model(model).collection.find({}).toArray();

  const all = await Media.find({ storage: 'local' });
  let moved = 0;
  for (const m of all) {
    let folder = 'unused';
    for (const [model, rule] of RULES) {
      const hit = docs[model].find((d) => JSON.stringify(d).includes(m.url));
      if (hit) { folder = (await rule(hit)).replace(/\/+$/, '').replace(/\/\//g, '/'); break; }
    }
    folder = media.cleanFolder(folder);
    if (m.folder === folder && m.key.startsWith(`${folder}/`)) continue;
    console.log(`${dry ? '[dry] ' : ''}${m.key}  ->  ${folder}/`);
    if (!dry) {
      if (!fs.existsSync(path.join(uploadDir, m.key))) { console.log('   (file missing on disk, skipped)'); continue; }
      await media.moveToFolder(m, folder);
      for (const [model] of RULES) docs[model] = await mongoose.model(model).collection.find({}).toArray(); // urls changed
    }
    moved += 1;
  }
  const loose = fs.readdirSync(uploadDir).filter((f) => /\.(webp|jpe?g|png|gif)$/i.test(f));
  console.log(`${dry ? 'Would move' : 'Moved'} ${moved} image(s).${loose.length && !dry ? ` ${loose.length} file(s) in uploads/ are not in the media library (left as they are).` : ''}`);
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
