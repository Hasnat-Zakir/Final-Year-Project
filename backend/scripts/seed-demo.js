// Demo/dev content: enriches regions & destinations, adds culture articles, blog posts, FAQs, emergency contacts,
// static pages and the homepage layout. Everything is general, widely known information written for a student
// demo - an editor should verify it in the admin panel before real use (needsReview stays true).
//   node scripts/seed-content.js --publish   (regions, destinations, categories first)
//   node scripts/seed-demo.js
// Re-running is safe: documents are matched by slug; homepage is only built if it is empty.
require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const slugify = require('../src/utils/slugify');
const Region = require('../src/models/Region');
const Destination = require('../src/models/Destination');
const Category = require('../src/models/CulturalCategory');
const Article = require('../src/models/CulturalArticle');
const Blog = require('../src/models/BlogPost');
const Faq = require('../src/models/Faq');
const Emergency = require('../src/models/EmergencyContact');
const Page = require('../src/models/Page');
const Section = require('../src/models/HomepageSection');
const Settings = require('../src/models/WebsiteSettings');

const now = new Date();
const p = (...t) => t.map((x) => `<p>${x}</p>`).join('');
const ul = (...t) => `<ul>${t.map((x) => `<li>${x}</li>`).join('')}</ul>`;

// ---- Regions: [name, summary, description, featured]
const REGIONS = {
  Gilgit: ['Capital and gateway of Gilgit-Baltistan, where the Karakoram, Himalaya and Hindu Kush meet.',
    p('Gilgit is the administrative centre of the region and the usual starting point for journeys on the Karakoram Highway. It sits near the confluence of the Gilgit and Hunza rivers.', 'Nearby valleys such as Naltar and the road towards Hunza, Skardu and Chitral make it a natural base for travellers.'), true],
  Hunza: ['A famous valley of orchards, ancient forts and views of Rakaposhi and the Karakoram giants.',
    p('Hunza is one of the best-known destinations in Gilgit-Baltistan. The valley follows the Karakoram Highway north towards the Khunjerab Pass and the border with China.', 'Visitors come for Baltit and Altit forts, Attabad Lake, Passu, apricot blossom in spring and golden autumn colours.', 'Burushaski, Wakhi and Shina are spoken in different parts of the valley.'), true],
  Skardu: ['Main gateway to Baltistan, the Deosai plateau and the great peaks of the Karakoram.',
    p('Skardu lies on a wide plain along the Indus River and is the base for expeditions to K2 and other peaks, as well as for easier trips to lakes and the Deosai plateau.', 'The local language is Balti, a Tibetic language, reflecting the region\'s historical links with Ladakh and Tibet.'), true],
  Ghizer: ['Western valleys of lakes, rivers and high passes linking Gilgit-Baltistan with Chitral.', p('Ghizer is the westernmost district, known for Phander, Khalti Lake and river valleys. Khowar, Shina, Burushaski and Wakhi are all spoken here.'), false],
  Astore: ['Green valley on the way to Deosai, with views of Nanga Parbat.', p('Astore lies south-east of Gilgit. Its meadows and lakes, such as Rama, attract hikers and summer visitors.'), false],
  Nagar: ['Valley facing Hunza across the river, known for Rakaposhi views and glaciers.', p('Nagar lies on the opposite bank of the Hunza River. It is known for its villages, glaciers and mountain scenery.'), false],
  Ghanche: ['Khaplu and the Hushe valley - Balti heritage in the shadow of Masherbrum.', p('Ghanche is in eastern Baltistan. Its main town, Khaplu, is known for its historic palace and traditional architecture.'), false],
  Shigar: ['A fertile valley of orchards and a gateway to the Baltoro Glacier.', p('Shigar is known for Shigar Fort and as the starting point for treks into the Karakoram towards K2.'), false],
  Kharmang: ['Remote eastern district on the Indus, close to the Line of Control.', p('Kharmang is a quiet district with river valleys and traditional Balti villages.'), false],
  Diamer: ['Home of Nanga Parbat, the ninth-highest mountain in the world.', p('Diamer is on the Karakoram Highway south-west of Gilgit. It includes the approach to Fairy Meadows and Nanga Parbat. Shina is the main language.'), false],
  'Gupis-Yasin': ['High valleys of the upper Ghizer river, with lakes and alpine scenery.', p('Gupis-Yasin lies in the north-west of Ghizer. Khowar and Burushaski are widely spoken.'), false],
};

// ---- Destinations: name -> [description, seasons, duration, accessibility, featured]
const DEST = {
  'Hunza Valley': ['Hunza is a long valley along the Karakoram Highway surrounded by peaks above 7,000 metres. It is famous for terraced fields, apricot orchards and friendly villages.', ['spring', 'summer', 'autumn'], '3-5 days', 'Reached by the Karakoram Highway from Gilgit; paved road, about 2-3 hours to Karimabad.', true, 'Burushaski, Wakhi and Shina communities live in the valley.'],
  'Attabad Lake': ['Attabad Lake formed after a landslide blocked the Hunza River in 2010. Its turquoise water is now one of the most photographed places in the region.', ['spring', 'summer', 'autumn'], 'Half day', 'On the Karakoram Highway north of Karimabad; boats are available on the lake.', true, ''],
  'Passu Cones': ['The jagged Passu Cones rise above the village of Passu in upper Hunza. The nearby Passu Glacier and suspension bridge are popular with trekkers.', ['summer', 'autumn'], '1 day', 'Roadside viewpoint on the Karakoram Highway; short walks to the glacier.', true, ''],
  'Khunjerab Pass': ['At roughly 4,700 metres, Khunjerab is the highest paved border crossing in the world, connecting Pakistan and China along the Karakoram Highway.', ['summer'], '1 day', 'Open seasonally; travel needs checking of current rules and permits before the trip.', false, ''],
  Karimabad: ['Karimabad is the main town of Hunza, with bazaars, guesthouses and views of Rakaposhi and Ultar Sar.', ['spring', 'summer', 'autumn'], '1-2 days', 'Short road from the Karakoram Highway; walkable town.', false, ''],
  'Baltit Fort': ['Baltit Fort stands above Karimabad and was the home of the Mirs of Hunza for centuries. It has been restored and is open as a museum.', ['spring', 'summer', 'autumn'], '2-3 hours', 'A short uphill walk from Karimabad bazaar.', true, 'One of the best-known heritage sites of Gilgit-Baltistan.'],
  'Altit Fort': ['Altit Fort is considered older than Baltit and overlooks the village of Altit with fine views of the valley below.', ['spring', 'summer', 'autumn'], '1-2 hours', 'Close to Karimabad by road or a pleasant walk.', false, ''],
  Skardu: ['Skardu is the capital of Baltistan, set on a broad plain where the Indus and Shigar rivers meet. It is the base for treks and expeditions.', ['spring', 'summer', 'autumn'], '2-4 days', 'Reached by flight from Islamabad (weather permitting) or by road via the Karakoram Highway.', true, ''],
  'Shangrila Resort': ['Shangrila Resort sits beside Lower Kachura Lake near Skardu and is a popular stop for visitors.', ['spring', 'summer', 'autumn'], 'Half day', 'About 30 minutes by road from Skardu.', false, ''],
  'Satpara Lake': ['Satpara Lake is a large reservoir lake close to Skardu and is the main source of the town\'s water.', ['spring', 'summer', 'autumn'], '2-3 hours', 'Short drive from Skardu town.', false, ''],
  'Deosai National Park': ['Deosai is a vast high-altitude plateau, often called the Land of Giants. It is known for wildflowers in summer and for the Himalayan brown bear.', ['summer'], '1-2 days', 'Accessible only in summer, roughly June to September, as heavy snow blocks the road at other times.', true, ''],
  'Shigar Fort': ['Shigar Fort, also called Fong-Khar, is a restored fort and heritage guesthouse in the Shigar valley.', ['spring', 'summer', 'autumn'], '2-3 hours', 'About 1-2 hours by road from Skardu.', false, ''],
  'Khaplu Palace': ['Khaplu Palace, also known as Chaqchan, is a restored palace built by the former rulers of Khaplu and now run as a heritage hotel.', ['spring', 'summer', 'autumn'], '2-3 hours', 'About 3 hours by road from Skardu.', false, ''],
  'Manthoka Waterfall': ['Manthoka Waterfall is a scenic waterfall in the Kharmang district of Baltistan.', ['summer', 'autumn'], 'Half day', 'Remote; confirm road conditions locally before travel.', false, ''],
  'Basho Valley': ['Basho Valley is a green valley in the Skardu area reached by a rough mountain road, loved for its quiet villages and forests.', ['summer'], '1 day', 'Rough jeep road; local drivers recommended.', false, ''],
  'Naltar Valley': ['Naltar is an alpine valley near Gilgit known for forests, colourful lakes and winter skiing.', ['summer', 'winter'], '1-2 days', 'A jeep track climbs from the main road; a 4x4 is recommended.', true, ''],
  'Fairy Meadows': ['Fairy Meadows is a green plateau with a direct view of Nanga Parbat, reached by a jeep road and then a hike.', ['summer'], '2 days', 'A jeep road to the trailhead followed by a trek of a few hours; usually open in summer.', true, ''],
  'Rama Lake': ['Rama Lake lies near Rama meadow in Astore, surrounded by pine forest and meadows.', ['summer'], '1 day', 'Reached from Astore by road and a short drive or walk.', false, ''],
  'Phander Valley': ['Phander is a peaceful valley in Ghizer with a lake and river, popular for its calm atmosphere and trout fishing.', ['spring', 'summer', 'autumn'], '1-2 days', 'Long drive from Gilgit through Ghizer; confirm road conditions.', false, ''],
  'Khalti Lake': ['Khalti Lake is a clear lake in the Gupis-Yasin area that is known for its trout.', ['spring', 'summer', 'autumn'], 'Half day', 'On the road to Gupis from Gilgit.', false, ''],
};

// ---- Culture articles: category name -> [title, summary, body, facts[], communities]
const ARTICLES = {
  'Traditional Food': [
    ['Chapshuro', 'A traditional filled flatbread of Hunza.', p('Chapshuro is a flatbread filled with minced meat and onions, usually fried or baked. It is often served on special occasions in Hunza.'), [['Region', 'Hunza']], ['burusho']],
    ['Mamtu', 'Steamed dumplings enjoyed across Gilgit-Baltistan.', p('Mamtu are steamed dumplings with a meat filling, similar to dumplings found across the Himalayan region.'), [['Type', 'Steamed dumplings']], []],
    ['Harissa', 'A slow-cooked wheat and meat dish from Baltistan.', p('Harissa is made by slowly cooking wheat with meat until smooth and rich. It is a warming dish for the cold winters.'), [['Region', 'Baltistan']], ['balti']],
    ['Apricot Dishes of Hunza', 'Dried apricots, oil and kernels are part of everyday life.', p('Apricots grow throughout Hunza and are dried for winter. Apricot kernels also provide cooking oil used in local dishes.'), [['Main ingredient', 'Apricot']], ['burusho']],
  ],
  Languages: [
    ['Shina', 'Widely spoken in Gilgit, Astore, Diamer and parts of Ghizer.', p('Shina is an Indo-Aryan language and the most widely spoken language of Gilgit-Baltistan.'), [['Family', 'Indo-Aryan']], ['shina']],
    ['Balti', 'A Tibetic language spoken in Baltistan.', p('Balti is spoken in Skardu, Shigar, Ghanche and Kharmang. It belongs to the Tibetic family and reflects historical links with Ladakh and Tibet.'), [['Family', 'Tibetic']], ['balti']],
    ['Burushaski', 'A language isolate spoken in Hunza, Nagar and Yasin.', p('Burushaski has no proven relation to any other language family, which makes it one of the world\'s language isolates.'), [['Family', 'Language isolate']], ['burusho']],
    ['Wakhi', 'An Iranian language spoken in upper Hunza and Ishkoman.', p('Wakhi is an Eastern Iranian language spoken by communities in Gojal in upper Hunza and nearby valleys.'), [['Family', 'Iranian']], ['wakhi']],
    ['Khowar', 'The main language of Chitral, also spoken in Ghizer.', p('Khowar is an Indo-Aryan language spoken in Ghizer, Gupis and Yasin as well as in Chitral.'), [['Family', 'Indo-Aryan']], ['khowar']],
  ],
  'Historical Places': [
    ['Baltit Fort', 'Restored fort above Karimabad, once home of the Mirs of Hunza.', p('Baltit Fort is hundreds of years old and was restored in the 1990s. It is now a museum open to visitors.'), [['Place', 'Karimabad, Hunza']], []],
    ['Khaplu Palace', 'A restored palace of the former rulers of Khaplu.', p('Also called Chaqchan, the palace shows traditional Balti architecture and now works as a heritage hotel.'), [['Place', 'Khaplu, Ghanche']], ['balti']],
    ['Shigar Fort', 'A restored fort and heritage guesthouse in Shigar.', p('Shigar Fort, also known as Fong-Khar, was restored and opened to guests as a heritage property.'), [['Place', 'Shigar']], ['balti']],
  ],
  Festivals: [
    ['Apricot Blossom Season', 'Spring in Hunza, when orchards bloom white and pink.', p('Every spring the apricot and cherry orchards of Hunza burst into blossom, drawing visitors to the valley.'), [['Season', 'Spring']], []],
    ['Shandur Polo Festival', 'High-altitude polo played between Gilgit-Baltistan and Chitral teams.', p('The festival takes place on the Shandur Pass, often described as the highest polo ground in the world.'), [['Season', 'Summer']], []],
  ],
  Handicrafts: [
    ['Woollen Caps and Shawls', 'Warm handmade woollens suited to mountain winters.', p('Woollen caps, shawls and socks are woven in many valleys. The Gilgiti and Chitrali style caps are especially recognisable.'), [['Material', 'Wool']], []],
  ],
  'Traditional Dresses': [
    ['Traditional Caps of Gilgit-Baltistan', 'Woollen caps are a daily part of men\'s dress.', p('Rolled-brim woollen caps are worn across the region and differ in style from valley to valley.'), [['Item', 'Woollen cap']], []],
  ],
  'Culture and Lifestyle': [
    ['Mountain Hospitality', 'Welcoming guests is central to life in the valleys.', p('Visitors are commonly welcomed with tea and dried fruit. Respectful dress and asking before taking photographs of people are appreciated.'), [], []],
  ],
};

const BLOG = [
  ['Best Time to Visit Gilgit-Baltistan', 'A season-by-season guide to planning your trip.', p('<strong>Spring (April-May)</strong> brings blossom to Hunza and pleasant temperatures in the valleys.', '<strong>Summer (June-August)</strong> is the main season for Deosai, Fairy Meadows and high lakes, when most roads are open.', '<strong>Autumn (September-October)</strong> offers golden foliage and clear skies, especially in Hunza.', '<strong>Winter (December-February)</strong> is cold and some roads close, but it is quiet and suits visitors who want snow and calm.'), ['planning', 'seasons']],
  ['A First-Time Guide to Hunza Valley', 'What to see and how long to stay.', p('Base yourself in Karimabad for Baltit Fort and sunsets over Rakaposhi, then travel north to Attabad Lake and Passu.', 'Plan at least three days if you want to travel at a relaxed pace.'), ['hunza', 'guide']],
  ['Visiting Deosai National Park', 'Plan around the short summer season.', p('Deosai is high, open and cold even in summer. Bring warm layers and sun protection, and carry water and snacks.', 'The road is usually open only from around June to September.'), ['skardu', 'nature']],
  ['Travelling Respectfully in the Mountains', 'Simple habits that protect people and places.', ul('Ask before photographing people, especially women.', 'Dress modestly in villages.', 'Carry your waste back out.', 'Support local guides, guesthouses and shops.', 'Do not disturb wildlife or take plants and stones.'), ['responsible', 'tips']],
  ['Packing List for Northern Pakistan', 'What to bring for a trip in the mountains.', ul('Warm layers and a windproof jacket, even in summer.', 'Comfortable walking shoes.', 'Sunscreen, sunglasses and a hat.', 'A power bank and offline maps.', 'Personal medicines and a basic first-aid kit.', 'Some cash, as ATMs can be limited in remote areas.'), ['planning', 'tips']],
];

const FAQS = [
  ['General', 'When is the best time to visit Gilgit-Baltistan?', p('Most visitors travel between April and October. Summer is best for high places such as Deosai and Fairy Meadows, while autumn is popular for colour in Hunza.')],
  ['General', 'How do I reach Gilgit-Baltistan?', p('You can travel by road on the Karakoram Highway, or fly from Islamabad to Gilgit or Skardu. Flights depend on the weather and can be delayed, so keep a flexible schedule.')],
  ['General', 'Is it safe to travel here?', p('Many visitors travel to Gilgit-Baltistan each year. Check current travel advice and road conditions before leaving, and share your plan with family or your tour agency.')],
  ['Planning', 'How many days do I need?', p('A week allows Hunza and Skardu at a relaxed pace. Ten days or more lets you add places such as Fairy Meadows or Naltar.')],
  ['Planning', 'Do I need permits?', p('Most popular destinations are open to visitors, but some border or high-altitude areas need permission. Always confirm current rules with a registered agency before you travel.')],
  ['Planning', 'Can I use the trip planner on this website?', p('Yes. Create a free account and use the Trip Planner in your dashboard to organise destinations and days.')],
  ['Bookings', 'How do I book a tour package?', p('Open a package, choose your dates and send a booking request. The agency reviews it and confirms. Payment is made manually, and you receive a trip ID after confirmation.')],
  ['Bookings', 'How do I pay for a booking?', p('Payments are manual. After the agency accepts your request, follow the payment methods shown and upload your receipt. The agency verifies it.')],
  ['Bookings', 'Can I book a hotel or guesthouse?', p('Yes. Browse Stay, choose a property and room, and send a booking request to the owner.')],
  ['Accounts', 'How do I list my agency or hotel?', p('Register as a travel agency or hotel owner. An administrator verifies new agencies and properties before they appear publicly.')],
  ['Accounts', 'I forgot my password. What should I do?', p('Use the Forgot password link on the login page and follow the email instructions.')],
  ['Safety', 'What should I do in an emergency?', p('See the Emergency page for important contact numbers. If you are on a tracked trip, you can also send an SOS alert to your agency.')],
];

const EMERGENCY = [
  ['Police', '15', 'National police emergency number.', 'Pakistan'],
  ['Rescue 1122', '1122', 'Emergency rescue service. Availability can vary by area.', 'Gilgit-Baltistan'],
  ['Ambulance (Edhi)', '115', 'Ambulance service run by the Edhi Foundation.', 'Pakistan'],
  ['Fire Brigade', '16', 'Fire emergency number.', 'Pakistan'],
];

const PAGES = [
  ['about-us', 'About Us', p('Gilgit-Baltistan Tourism & Culture is a platform to help visitors discover the mountains, valleys, languages and heritage of Gilgit-Baltistan.', 'You can explore destinations on the map, read about local culture, compare tour packages from verified agencies, find places to stay, and plan your own trip.', 'Our aim is to make travel here easier for visitors and to support local agencies, guesthouses and communities.')],
  ['contact-us', 'Contact Us', p('We would love to hear from you. For questions about trips, bookings or this website, please use the details in the footer or contact the agency listed on a package page.', 'Business owners can register as an agency or hotel owner to list their services.')],
  ['privacy-policy', 'Privacy Policy', p('We collect only the information needed to run your account and bookings, such as your name, email and trip details.', 'We do not sell your personal information. Location sharing during tracked trips is optional and controlled by you.', 'This is a student project policy and should be reviewed before real-world use.')],
  ['terms-and-conditions', 'Terms & Conditions', p('By using this website you agree to use it lawfully and to provide accurate information.', 'Bookings are arrangements between travellers and agencies or property owners. Please read the details of each package carefully.', 'This is a demo text and should be reviewed before real-world use.')],
];

const upsert = (Model, slug, doc) => Model.updateOne({ slug }, { $set: doc, $setOnInsert: { slug } }, { upsert: true });

(async () => {
  await connectDB();
  const regions = await Region.find();
  if (!regions.length) throw new Error('Run "node scripts/seed-content.js --publish" first.');
  const rid = Object.fromEntries(regions.map((r) => [r.name, r._id]));
  const c = { regions: 0, destinations: 0, articles: 0, blog: 0, faqs: 0, emergency: 0, pages: 0 };

  for (const [name, [summary, description, featured]] of Object.entries(REGIONS)) {
    const r = await Region.updateOne({ name }, { $set: { summary, description, featured, status: 'published' } });
    c.regions += r.modifiedCount;
  }
  for (const [name, [description, bestSeason, visitDuration, accessibility, featured, culturalSignificance]] of Object.entries(DEST)) {
    const r = await Destination.updateOne({ slug: slugify(name) }, { $set: { description, bestSeason, visitDuration, accessibility, featured, culturalSignificance, status: 'published', publishedAt: now } });
    c.destinations += r.modifiedCount;
  }
  const cats = Object.fromEntries((await Category.find()).map((x) => [x.name, x]));
  for (const [catName, items] of Object.entries(ARTICLES)) {
    if (!cats[catName]) continue;
    for (const [i, [title, summary, body, facts, communities]] of items.entries()) {
      await upsert(Article, slugify(title), {
        title, summary, body, category: cats[catName]._id, communities, featured: i === 0,
        facts: facts.map(([label, value]) => ({ label, value })), status: 'published', publishedAt: now, needsReview: true,
        sources: 'General knowledge entry for demo purposes - needs editor verification.',
      });
      c.articles++;
    }
  }
  for (const [i, [title, summary, body, tags]] of BLOG.entries()) {
    await upsert(Blog, slugify(title), { title, summary, body, tags, authorName: 'Editorial Team', featured: i < 2, status: 'published', publishedAt: new Date(now - i * 864e5 * 3), needsReview: true });
    c.blog++;
  }
  for (const [i, [group, question, answer]] of FAQS.entries()) {
    await upsert(Faq, slugify(question).slice(0, 80), { question, answer, group, order: i, featured: i < 4, status: 'published', publishedAt: now });
    c.faqs++;
  }
  for (const [i, [name, phone, description, area]] of EMERGENCY.entries()) {
    await upsert(Emergency, slugify(name), { name, phone, description, area, order: i, featured: true, status: 'published', publishedAt: now });
    c.emergency++;
  }
  for (const [slug, title, body] of PAGES) {
    await Page.updateOne({ slug }, { $set: { title, body, status: 'published' }, $setOnInsert: { slug } }, { upsert: true });
    c.pages++;
  }

  await Settings.updateOne({ key: 'main' }, { $set: { description: 'Discover destinations, culture, tours and stays across Gilgit-Baltistan.', 'seo.title': 'Gilgit-Baltistan Tourism & Culture', 'seo.description': 'Explore destinations, culture, tours and places to stay in Gilgit-Baltistan.', 'seo.keywords': 'Gilgit-Baltistan, Hunza, Skardu, tourism, culture, trekking' } });

  let home = 'kept existing';
  if (!(await Section.countDocuments())) {
    await Section.insertMany([
      { type: 'hero', title: 'Discover Gilgit-Baltistan', subtitle: 'Mountains, valleys, languages and heritage in the heart of the Karakoram.', config: { align: 'left', images: [], cta: { label: 'Explore destinations', link: '/explore' }, secondaryCta: { label: 'View tours', link: '/packages' } } },
      { type: 'content', title: 'Featured destinations', subtitle: 'Places travellers love to visit.', config: { source: 'destinations', featuredOnly: true, limit: 6, cta: { label: 'See all destinations', link: '/explore' } } },
      { type: 'cards', title: 'Plan your journey', subtitle: 'Everything you need in one place.', config: { columns: 4, items: [
        { title: 'Interactive map', description: 'See destinations and stays on the map.', link: '/map' },
        { title: 'Tour packages', description: 'Compare trips from verified agencies.', link: '/packages' },
        { title: 'Places to stay', description: 'Hotels and guesthouses across the region.', link: '/stay' },
        { title: 'Trip planner', description: 'Build your own itinerary.', link: '/dashboard/plans' },
      ] } },
      { type: 'content', title: 'Explore the regions', subtitle: 'From Hunza to Baltistan.', config: { source: 'regions', featuredOnly: true, limit: 3 } },
      { type: 'content', title: 'Culture and heritage', subtitle: 'Languages, food, festivals and history.', config: { source: 'culture', featuredOnly: true, limit: 6, cta: { label: 'Discover culture', link: '/culture' } } },
      { type: 'text', title: 'Travel with care', subtitle: '', config: { align: 'center', body: 'The mountains and the people who live in them are what make this region special. Travel respectfully, support local businesses and leave places as you found them.' } },
      { type: 'cta', title: 'Ready to plan your trip?', config: { text: 'Create a free account to book tours, plan trips and track your journey.', button: { label: 'Get started', link: '/register' } } },
    ].map((s, order) => ({ ...s, order })));
    home = 'created 7 sections';
  }
  console.log('Updated/added:', JSON.stringify(c), '| homepage:', home);
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
