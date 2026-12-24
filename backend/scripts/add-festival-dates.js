// Adds a "Date" fact to every festival: the fixed date where there is one, otherwise the usual months.
// node scripts/add-festival-dates.js
require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const Art = require('../src/models/CulturalArticle');
const D = {
  'dada-novroz-festival-gilgit-baltistan': 'Fixed: 21 March every year',
  'gilgit-baltistan-independence-day': 'Fixed: 1 November every year',
  'mayphung-festival-gilgit-baltistan': 'Around 21 December (winter solstice)',
  'shandur-polo-festival': 'Not fixed: June or July (dates announced each year)',
  'apricot-blossom-season': 'Not fixed: mid-March to mid-April, depending on weather and altitude',
  'ginani-festival': 'Not fixed: July to August, when the grain harvest is ready',
  'jashn-e-baharan': 'Not fixed: March to April, when the blossom opens',
  'babusar-polo-festival': 'Not fixed: July to August, when Babusar Pass is open',
  'jashn-e-ghanche': 'Not fixed: July to August (announced each year)',
  'baba-ghundi-festival': 'Not fixed: September to October, after the harvest',
  'thumushaling-festival': 'Not fixed: November to December, after the harvest',
  'takhum-raizi-festival': 'Not fixed: March to April, at the start of sowing',
  'nasalo-festival': 'Not fixed: November to December, with the first snow',
  'naltar-ski-festival': 'Not fixed: January to February, when there is enough snow',
  'sevendays-winter-feast': 'Not fixed: December to February',
  'khalti-ice-hockey-festival': 'Not fixed: January to February, when the lake ice is safe',
  'jashn-e-azadi-polo-festival': 'Not fixed: late October to early November, around 1 November',
  'sarfaranga-cold-desert-rally': 'Not fixed: September to October (announced each year)',
  'silk-route-festival': 'Not fixed: June to August (announced each year)',
};
(async () => {
  await connectDB();
  for (const [slug, v] of Object.entries(D)) {
    const a = await Art.findOne({ slug });
    if (!a) { console.log('missing', slug); continue; }
    a.facts = [{ label: 'Date', value: v }, ...a.facts.filter((f) => f.label !== 'Date')];
    await a.save();
  }
  console.log('done');
  await mongoose.disconnect();
})();
