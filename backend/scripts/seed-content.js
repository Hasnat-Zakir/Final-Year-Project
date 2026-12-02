// Seeds starter regions, destinations, culture categories and a few food entries.
//
// IMPORTANT: coordinates are APPROXIMATE and descriptions are deliberately minimal.
// Everything is flagged needsReview=true and saved as DRAFT, so nothing unverified becomes public by accident.
// An editor should verify each item in the admin panel, then publish it.
//   node scripts/seed-content.js            -> drafts
//   node scripts/seed-content.js --publish  -> publish immediately (demo/dev only)
// Re-running never overwrites edits (insert-only).
require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const slugify = require('../src/utils/slugify');
const Region = require('../src/models/Region');
const Destination = require('../src/models/Destination');
const Category = require('../src/models/CulturalCategory');
const Article = require('../src/models/CulturalArticle');

const status = process.argv.includes('--publish') ? 'published' : 'draft';
const pt = (lat, lng) => ({ type: 'Point', coordinates: [lng, lat] });

const REGIONS = [
  ['Gilgit', 35.92, 74.31, ['Shina']], ['Hunza', 36.32, 74.65, ['Burushaski', 'Wakhi', 'Shina']],
  ['Skardu', 35.30, 75.63, ['Balti']], ['Ghizer', 36.17, 73.77, ['Khowar', 'Shina', 'Burushaski', 'Wakhi']],
  ['Astore', 35.34, 74.85, ['Shina']], ['Nagar', 36.30, 74.78, ['Burushaski', 'Shina']],
  ['Ghanche', 35.16, 76.33, ['Balti']], ['Shigar', 35.42, 75.73, ['Balti']],
  ['Kharmang', 34.93, 76.20, ['Balti']], ['Diamer', 35.42, 74.10, ['Shina']],
  ['Gupis-Yasin', 36.22, 73.40, ['Khowar', 'Burushaski']],
];

// [name, region, category, lat, lng, summary]
const DESTINATIONS = [
  ['Hunza Valley', 'Hunza', 'valley', 36.32, 74.65, ''],
  ['Attabad Lake', 'Hunza', 'lake', 36.32, 74.86, 'Lake in Hunza along the Karakoram Highway.'],
  ['Passu Cones', 'Hunza', 'peak', 36.47, 74.89, 'Pyramid-shaped peaks near Passu village in upper Hunza.'],
  ['Khunjerab Pass', 'Hunza', 'pass', 36.85, 75.42, 'High mountain pass on the Karakoram Highway at the Pakistan-China border.'],
  ['Karimabad', 'Hunza', 'village', 36.32, 74.66, 'Main town of the Hunza Valley.'],
  ['Baltit Fort', 'Hunza', 'fort', 36.3197, 74.6628, 'Historic fort overlooking Karimabad.'],
  ['Altit Fort', 'Hunza', 'fort', 36.3239, 74.6733, 'Historic fort in Altit, Hunza.'],
  ['Skardu', 'Skardu', 'valley', 35.2971, 75.6333, 'Main town of Baltistan.'],
  ['Shangrila Resort', 'Skardu', 'resort', 35.333, 75.43, 'Resort at Lower Kachura Lake near Skardu.'],
  ['Satpara Lake', 'Skardu', 'lake', 35.227, 75.69, 'Lake near Skardu.'],
  ['Deosai National Park', 'Skardu', 'national_park', 35.05, 75.4, 'High-altitude plateau national park.'],
  ['Shigar Fort', 'Shigar', 'fort', 35.4283, 75.7358, 'Historic fort in Shigar, Baltistan.'],
  ['Khaplu Palace', 'Ghanche', 'fort', 35.1597, 76.3358, 'Historic palace in Khaplu.'],
  ['Manthoka Waterfall', 'Kharmang', 'waterfall', 34.97, 76.1, ''],
  ['Basho Valley', 'Skardu', 'valley', 35.45, 75.55, ''],
  ['Naltar Valley', 'Gilgit', 'valley', 36.1667, 74.1833, 'Alpine valley near Gilgit.'],
  ['Fairy Meadows', 'Diamer', 'meadow', 35.3869, 74.5828, 'Alpine meadow with views of Nanga Parbat.'],
  ['Rama Lake', 'Astore', 'lake', 35.3, 74.8, 'Lake near Rama meadow in Astore.'],
  ['Phander Valley', 'Ghizer', 'valley', 36.18, 72.95, ''],
  ['Khalti Lake', 'Gupis-Yasin', 'lake', 36.19, 73.43, ''],
];

const CATEGORIES = [
  ['Traditional Dresses', 'Traditional dress of the communities of Gilgit-Baltistan.'],
  ['Traditional Food', 'Traditional dishes and regional cuisine.'],
  ['Languages', 'The languages spoken across Gilgit-Baltistan.'],
  ['Festivals', 'Traditional and seasonal festivals.'],
  ['Music and Dance', 'Traditional music and dance.'],
  ['Handicrafts', 'Traditional crafts and handmade goods.'],
  ['Historical Places', 'Forts, palaces, mosques and other heritage sites.'],
  ['Famous Personalities', 'Notable people from Gilgit-Baltistan.'],
  ['Traditional Architecture', 'Traditional houses and building styles.'],
  ['Culture and Lifestyle', 'Customs, hospitality and everyday life.'],
];

// Only well-established basics; an editor must expand and verify before publishing.
const FOODS = [
  ['Chapshuro', 'A traditional filled flatbread, associated with Hunza.', 'Hunza'],
  ['Mamtu', 'Traditional steamed dumplings.', null],
  ['Harissa', 'A slow-cooked dish of wheat and meat, associated with Baltistan.', 'Skardu'],
];

async function insertOnce(Model, slug, doc) {
  const r = await Model.updateOne({ slug }, { $setOnInsert: { ...doc, slug } }, { upsert: true });
  return r.upsertedCount;
}

(async () => {
  await connectDB();
  const counts = { regions: 0, destinations: 0, categories: 0, articles: 0 };
  const publishedAt = status === 'published' ? new Date() : undefined;

  for (const [i, [name, lat, lng, languages]] of REGIONS.entries()) {
    counts.regions += await insertOnce(Region, slugify(name), { name, languages, location: pt(lat, lng), order: i, status, needsReview: true });
  }
  const regionId = Object.fromEntries((await Region.find().select('name')).map((r) => [r.name, r._id]));

  for (const [name, region, category, lat, lng, summary] of DESTINATIONS) {
    counts.destinations += await insertOnce(Destination, slugify(name), {
      name, region: regionId[region], category, summary, location: pt(lat, lng), status, publishedAt, needsReview: true,
    });
  }
  for (const [i, [name, description]] of CATEGORIES.entries()) {
    counts.categories += await insertOnce(Category, slugify(name), { name, description, order: i, status: 'published' });
  }
  const food = await Category.findOne({ slug: 'traditional-food' });
  for (const [title, summary, region] of FOODS) {
    counts.articles += await insertOnce(Article, slugify(title), {
      title, summary, category: food._id, regions: region ? [regionId[region]] : [], status, publishedAt, needsReview: true,
      sources: 'Starter entry - needs editor verification and expansion.',
    });
  }
  console.log(`Inserted (new only): ${JSON.stringify(counts)} | status=${status}`);
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
