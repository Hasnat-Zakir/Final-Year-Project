// Ready-made trip routes for the budget planner (admins edit them under Admin -> Trip planning).
// Driving distances are approximate road kilometres for that day. Re-running replaces routes by slug.
//   node scripts/seed-trip-routes.js     (after seed-content.js / seed-demo.js)
require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const slugify = require('../src/utils/slugify');
const Destination = require('../src/models/Destination');
const TripRoute = require('../src/models/TripRoute');
const PlannerSettings = require('../src/models/PlannerSettings');

// [name, startPoint, interests, bestMonths, summary, days: [title, [destinations], km, extraCost (per group), note]]
const ROUTES = [
  ['Naltar Valley Getaway', 'Gilgit', ['lakes', 'nature', 'family'], 'May – October (ski season in winter)', 'A short escape from Gilgit to the pine forests and colourful lakes of Naltar.', [
    ['Gilgit to Naltar', ['Naltar Valley'], 45, 0, 'The last part of the road is rough; a 4x4 is best.'],
    ['Naltar lakes and back', ['Naltar Valley'], 75, 0, 'Morning at the Naltar (Bashkiri) lakes, drive back to Gilgit.']]],
  ['Hunza Highlights', 'Gilgit', ['heritage', 'lakes', 'family', 'culture'], 'April – October', 'The best of Hunza in three days: the royal forts, Karimabad and turquoise Attabad Lake.', [
    ['Gilgit to Karimabad', ['Karimabad', 'Baltit Fort'], 110, 0, 'Stop at the Rakaposhi viewpoint on the Karakoram Highway.'],
    ['Altit, Attabad and Passu', ['Altit Fort', 'Attabad Lake', 'Passu Cones'], 120, 3000, 'Boat ride on Attabad Lake (about PKR 3,000 per boat).'],
    ['Back to Gilgit', ['Hunza Valley'], 100, 0, '']]],
  ['Fairy Meadows & Nanga Parbat', 'Gilgit', ['trekking', 'nature', 'adventure', 'photography'], 'June – September', 'Jeep and a short trek to the meadows under Nanga Parbat, the "Killer Mountain".', [
    ['Gilgit to Fairy Meadows', ['Fairy Meadows'], 90, 12000, 'Drive to Raikot Bridge, shared jeep to Tatto (about PKR 12,000 per jeep, return), then a 2–3 hour walk.'],
    ['Beyal Camp and viewpoint', ['Fairy Meadows'], 0, 0, 'Day hike to Beyal Camp and the Nanga Parbat viewpoint.'],
    ['Back to Gilgit', ['Fairy Meadows'], 90, 0, 'Walk down to Tatto, jeep to Raikot, drive to Gilgit.']]],
  ['Astore & Rama Lake', 'Gilgit', ['lakes', 'nature', 'trekking'], 'June – September', 'Quiet forests, Rama Lake and the east face of Nanga Parbat.', [
    ['Gilgit to Rama', ['Rama Lake'], 130, 0, 'Along the Indus and up the Astore valley.'],
    ['Rama Lake', ['Rama Lake'], 20, 4000, 'Jeep or hike up to the lake (jeep about PKR 4,000).'],
    ['Back to Gilgit', ['Rama Lake'], 130, 0, '']]],
  ['Ghizer Lakes', 'Gilgit', ['lakes', 'nature', 'photography'], 'May – October (best colours in late October)', 'West of Gilgit: the clear blue lakes of Khalti and Phander.', [
    ['Gilgit to Khalti', ['Khalti Lake'], 140, 0, ''],
    ['Khalti to Phander', ['Phander Valley'], 45, 0, 'Trout fishing and village walks.'],
    ['Phander Valley', ['Phander Valley'], 20, 0, 'Free day by the lake.'],
    ['Back to Gilgit', ['Phander Valley'], 170, 0, '']]],
  ['Skardu Essentials', 'Skardu', ['lakes', 'nature', 'heritage', 'family'], 'May – October (Deosai July – September)', 'Four days around Skardu: Shangrila, the Deosai plains and Shigar Fort.', [
    ['Skardu and Kachura lakes', ['Skardu', 'Shangrila Resort'], 60, 0, 'Arrive in Skardu by air or road.'],
    ['Deosai plains', ['Satpara Lake', 'Deosai National Park'], 200, 15000, '4x4 jeep for Deosai (about PKR 15,000 per jeep for the day).'],
    ['Shigar Fort', ['Shigar Fort'], 70, 0, ''],
    ['Departure from Skardu', ['Skardu'], 20, 0, '']]],
  ['Hunza & Khunjerab Pass', 'Gilgit', ['heritage', 'lakes', 'adventure', 'photography'], 'May – October (Khunjerab open 1 April – 30 November)', 'Hunza\'s forts and lakes and a drive to the China border at Khunjerab Pass (4,693 m).', [
    ['Gilgit to Karimabad', ['Karimabad', 'Baltit Fort'], 110, 0, ''],
    ['Altit and Eagle\'s Nest', ['Altit Fort', 'Hunza Valley'], 30, 0, 'Sunset from Eagle\'s Nest, Duikar.'],
    ['Attabad Lake and Passu', ['Attabad Lake', 'Passu Cones'], 60, 3000, 'Boat ride on Attabad Lake.'],
    ['Khunjerab Pass', ['Khunjerab Pass'], 170, 0, 'Khunjerab National Park entry fee is paid at the gate.'],
    ['Back to Gilgit', ['Hunza Valley'], 160, 0, '']]],
  ['Baltistan Heritage & Nature', 'Skardu', ['heritage', 'culture', 'lakes', 'nature'], 'May – October', 'A week in Baltistan: Deosai, Basho, and the restored palaces of Shigar and Khaplu.', [
    ['Skardu and Shangrila', ['Skardu', 'Shangrila Resort'], 60, 0, ''],
    ['Deosai plains', ['Satpara Lake', 'Deosai National Park'], 200, 15000, '4x4 jeep for Deosai.'],
    ['Basho Valley', ['Basho Valley'], 80, 8000, 'Jeep for the Basho road.'],
    ['Shigar Fort', ['Shigar Fort'], 40, 0, ''],
    ['Shigar to Khaplu', ['Khaplu Palace'], 120, 0, ''],
    ['Manthokha Waterfall', ['Manthoka Waterfall'], 90, 0, ''],
    ['Back to Skardu', ['Skardu'], 100, 0, '']]],
  ['Grand Hunza & Skardu', 'Gilgit', ['heritage', 'lakes', 'nature', 'adventure', 'photography'], 'May – October', 'The classic northern loop: Hunza and Khunjerab, then Skardu, Deosai and Shigar.', [
    ['Gilgit to Karimabad', ['Karimabad', 'Baltit Fort'], 110, 0, ''],
    ['Altit Fort', ['Altit Fort'], 20, 0, ''],
    ['Attabad Lake and Passu', ['Attabad Lake', 'Passu Cones'], 60, 3000, ''],
    ['Khunjerab Pass', ['Khunjerab Pass'], 170, 0, ''],
    ['Passu to Skardu', ['Skardu'], 330, 0, 'Long day: back through Gilgit and along the Indus.'],
    ['Shangrila and Kachura', ['Shangrila Resort'], 50, 0, ''],
    ['Deosai plains', ['Satpara Lake', 'Deosai National Park'], 200, 15000, '4x4 jeep for Deosai.'],
    ['Shigar Fort', ['Shigar Fort'], 70, 0, ''],
    ['Departure from Skardu', ['Skardu'], 20, 0, 'Fly out of Skardu or drive to Gilgit.']]],
];

(async () => {
  await connectDB();
  const dests = Object.fromEntries((await Destination.find().select('name images')).map((d) => [d.name, d]));
  for (const [i, [name, startPoint, interests, bestMonths, summary, days]] of ROUTES.entries()) {
    const slug = slugify(name);
    const missing = days.flatMap((d) => d[1]).filter((n) => !dests[n]);
    if (missing.length) console.log(`  ${name}: unknown destination(s) ${[...new Set(missing)].join(', ')}`);
    const images = [...new Set(days.flatMap((d) => d[1]).flatMap((n) => dests[n]?.images || []))].slice(0, 4);
    await TripRoute.findOneAndUpdate({ slug }, {
      name, slug, startPoint, interests, bestMonths, summary, images, order: i, status: 'published', publishedAt: new Date(), needsReview: true,
      days: days.map(([title, names, km, extraCost, note]) => ({ title, destinations: names.filter((n) => dests[n]).map((n) => dests[n]._id), km, extraCost, note })),
    }, { upsert: true, setDefaultsOnInsert: true });
  }
  if (!(await PlannerSettings.exists({ key: 'main' }))) await PlannerSettings.create({ key: 'main' });
  console.log(`Trip routes: ${ROUTES.length} published; planner rates ready`);
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
