// Demo stays (hotels, resorts, guesthouses, camps with rooms) and tour packages for the student project.
// Hotels are well-known real properties described with general public information; prices are indicative
// 2025-26 rates in PKR collected from travel guides and booking sites and MUST be checked before real use.
// The two agencies and the owner account are fictional demo accounts.
//   node scripts/seed-stays-tours.js        (after seed-content.js and seed-demo.js)
// Re-running is safe: everything is matched by slug / email and replaced.
require('dotenv').config();
require('./_guard')('seed-stays-tours.js');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const slugify = require('../src/utils/slugify');
const roleSvc = require('../src/services/roleService');
const Role = require('../src/models/Role');
const User = require('../src/models/User');
const Region = require('../src/models/Region');
const Destination = require('../src/models/Destination');
const Property = require('../src/models/Property');
const Room = require('../src/models/Room');
const Agency = require('../src/models/Agency');
const TourPackage = require('../src/models/TourPackage');

const p = (...t) => t.map((x) => `<p>${x}</p>`).join('');
const NOTE = 'Rates shown are indicative and change by season. Please confirm with the property before travelling.';

// [name, type, region, nearDestination (for photos), lat, lng, address, summary, description, facilities, rooms[[name,type,capacity,price,units]]]
const STAYS = [
  ['Hunza Serena Inn', 'hotel', 'Hunza', 'Karimabad', 36.3178, 74.6655, 'Karimabad, Hunza',
    'A Serena hotel in Karimabad with terraced gardens and views of Rakaposhi and Ultar peaks.',
    p('Hunza Serena Inn sits in Karimabad, a short walk from Baltit Fort and the old bazaar. Rooms are built in local style with wood and stone, and the gardens look across the valley to Rakaposhi.', 'It is a comfortable base for visiting Baltit and Altit forts, Eagle\'s Nest and Attabad Lake.', NOTE),
    ['wifi', 'parking', 'heating', 'hot_water', 'restaurant', 'generator', 'room_service', 'laundry', 'garden', 'mountain_view', 'tour_desk'],
    [['Deluxe Room', 'double', 2, 25000, 12], ['Twin Room', 'twin', 2, 25000, 8], ['Junior Suite', 'suite', 3, 38000, 3]]],
  ['Eagle\'s Nest Hotel', 'hotel', 'Hunza', 'Hunza Valley', 36.3297, 74.6875, 'Duikar, above Karimabad, Hunza',
    'A family-run hotel high above Karimabad, famous for sunrise and sunset views over the Hunza peaks.',
    p('Eagle\'s Nest Hotel is in Duikar village, the highest viewpoint above Karimabad. Guests walk up to the Eagle\'s Nest rocks for sunrise over Rakaposhi, Ladyfinger, Hunza Peak and Golden Peak.', 'The road up is steep, so a jeep or a good car is recommended.', NOTE),
    ['wifi', 'parking', 'heating', 'hot_water', 'restaurant', 'generator', 'mountain_view', 'family_rooms'],
    [['Standard Double', 'double', 2, 12000, 15], ['Family Room', 'family', 4, 18000, 6]]],
  ['Luxus Hunza Attabad Lake Resort', 'resort', 'Hunza', 'Attabad Lake', 36.3197, 74.8633, 'Attabad Lake, Gojal, Hunza',
    'A lakeside resort on the turquoise Attabad Lake, with boating and lake-view rooms.',
    p('This resort sits right on the shore of Attabad Lake, which formed after the 2010 landslide. Rooms and the restaurant face the turquoise water and the mountains of Gojal.', 'Boating and jet-ski rides are available on the lake in summer.', NOTE),
    ['wifi', 'parking', 'heating', 'hot_water', 'restaurant', 'generator', 'room_service', 'lake_view', 'mountain_view', 'family_rooms'],
    [['Lake View Room', 'double', 2, 30000, 14], ['Premium Lake Suite', 'suite', 3, 45000, 4]]],
  ['Passu Peak View Guest House', 'guest_house', 'Hunza', 'Passu Cones', 36.4596, 74.8902, 'Karakoram Highway, Passu, Gojal',
    'A simple, friendly guesthouse in Passu village facing the Passu Cones.',
    p('A small guesthouse on the Karakoram Highway in Passu village, looking straight at the Passu Cones (Tupopdan). It is a good stop on the way to Khunjerab Pass and for walks to the Hussaini suspension bridge and Passu glacier.', NOTE),
    ['wifi', 'parking', 'hot_water', 'restaurant', 'mountain_view', 'family_rooms'],
    [['Double Room', 'double', 2, 7000, 6], ['Family Room', 'family', 4, 10000, 3]]],
  ['Gilgit Serena Hotel', 'hotel', 'Gilgit', 'Naltar Valley', 35.9156, 74.3373, 'Jutial, Gilgit',
    'Gilgit\'s best-known hotel, with gardens and views of Rakaposhi, close to the city and airport.',
    p('Gilgit Serena Hotel is in Jutial, on the edge of Gilgit city. It is a popular first night for travellers arriving by air or by the Karakoram Highway before going on to Hunza, Naltar or Skardu.', NOTE),
    ['wifi', 'parking', 'heating', 'hot_water', 'restaurant', 'generator', 'room_service', 'laundry', 'garden', 'mountain_view', 'airport_transfer', 'tour_desk'],
    [['Deluxe Room', 'double', 2, 22000, 20], ['Executive Suite', 'suite', 3, 36000, 4]]],
  ['Naltar Pine Cottages', 'cottage', 'Gilgit', 'Naltar Valley', 36.1585, 74.1814, 'Naltar Bala, Gilgit',
    'Wooden cottages among the pine forest of Naltar, near the colourful Naltar lakes.',
    p('Simple wooden cottages in Naltar Bala, surrounded by pine forest. The road continues by jeep to the Naltar (Bashkiri) lakes. In winter the valley is known for skiing.', NOTE),
    ['parking', 'heating', 'hot_water', 'restaurant', 'mountain_view', 'family_rooms'],
    [['Two-person Cottage', 'cottage', 2, 9000, 6], ['Family Cottage', 'cottage', 5, 14000, 4]]],
  ['Shangrila Resort Skardu', 'resort', 'Skardu', 'Shangrila Resort', 35.4320, 75.4527, 'Lower Kachura, Skardu',
    'The famous "Heaven on Earth" resort on Lower Kachura Lake, with red-roofed chalets and gardens.',
    p('Shangrila Resort surrounds Lower Kachura Lake, about 25 km from Skardu town. Its red-roofed chalets, gardens and the old aircraft-shaped restaurant make it one of the best-known places to stay in Baltistan.', NOTE),
    ['wifi', 'parking', 'heating', 'hot_water', 'restaurant', 'generator', 'room_service', 'laundry', 'garden', 'lake_view', 'mountain_view', 'family_rooms'],
    [['Deluxe Chalet', 'double', 2, 30000, 20], ['Lake View Suite', 'suite', 3, 42000, 5]]],
  ['Hotel Mashabrum Skardu', 'hotel', 'Skardu', 'Skardu', 35.2955, 75.6331, 'Airport Road, Skardu',
    'A long-established mid-range hotel in Skardu town, close to the bazaar and airport road.',
    p('A practical base in Skardu town for trips to Satpara Lake, Deosai, Shigar and Khaplu. Many trekking and climbing groups heading to the Baltoro stay here.', NOTE),
    ['wifi', 'parking', 'heating', 'hot_water', 'restaurant', 'generator', 'laundry', 'tour_desk', 'airport_transfer'],
    [['Standard Double', 'double', 2, 12000, 25], ['Twin Room', 'twin', 2, 12000, 15], ['Family Room', 'family', 4, 18000, 5]]],
  ['Deosai Sheosar Lake Camp', 'campsite', 'Skardu', 'Deosai National Park', 35.0247, 75.2365, 'Sheosar Lake, Deosai Plains',
    'Summer tent camp on the Deosai plains near Sheosar Lake (open roughly July to September).',
    p('Spend a night on the Deosai plateau, one of the highest plains in the world, home to the Himalayan brown bear and wildflowers in summer. Tents come with sleeping bags and a hot dinner.', 'Nights are cold even in summer. The camp only runs when the plains are open, roughly July to September.', NOTE),
    ['camping_gear', 'restaurant', 'mountain_view', 'lake_view'],
    [['Two-person Tent', 'tent', 2, 6000, 12], ['Family Tent', 'tent', 4, 9000, 6]]],
  ['Serena Shigar Fort', 'hotel', 'Shigar', 'Shigar Fort', 35.4239, 75.7406, 'Shigar, Baltistan',
    'A restored 17th-century Raja\'s palace (Fong-Khar), now a heritage hotel and museum.',
    p('Shigar Fort, the "palace on the rock", was built by the Amacha rulers in the 17th century and restored by the Aga Khan Trust for Culture. Rooms are in the old palace and in traditional houses in the orchard garden.', NOTE),
    ['wifi', 'parking', 'heating', 'hot_water', 'restaurant', 'garden', 'mountain_view', 'tour_desk'],
    [['Garden House Room', 'double', 2, 28000, 10], ['Heritage Palace Room', 'suite', 2, 36000, 6]]],
  ['Serena Khaplu Palace', 'hotel', 'Ghanche', 'Khaplu Palace', 35.1600, 76.3367, 'Khaplu, Ghanche',
    'The 19th-century Yabgo palace in Khaplu, restored as a heritage hotel with views of Masherbrum range.',
    p('Khaplu Palace was built around 1840 by the Yabgo rulers and restored by the Aga Khan Trust for Culture. Today it is a heritage hotel and a small museum, with gardens and views towards the Shyok valley.', NOTE),
    ['wifi', 'parking', 'heating', 'hot_water', 'restaurant', 'garden', 'mountain_view', 'tour_desk'],
    [['Garden Room', 'double', 2, 28000, 12], ['Palace Suite', 'suite', 3, 40000, 4]]],
  ['Raikot Sarai Fairy Meadows', 'cottage', 'Diamer', 'Fairy Meadows', 35.3874, 74.5785, 'Fairy Meadows, below Nanga Parbat',
    'Wooden cabins in Fairy Meadows with a direct view of Nanga Parbat\'s north (Raikot) face.',
    p('Fairy Meadows is reached by jeep from Raikot Bridge to Tatto village, then a 2-3 hour walk. The cabins look straight at Nanga Parbat, the ninth-highest mountain in the world. A day walk continues to Beyal Camp and the Nanga Parbat viewpoint.', NOTE),
    ['hot_water', 'restaurant', 'mountain_view', 'camping_gear', 'family_rooms'],
    [['Wooden Cabin', 'cottage', 2, 12000, 10], ['Family Cabin', 'cottage', 4, 18000, 5], ['Tent', 'tent', 2, 5000, 10]]],
  ['Phander Lake View Motel', 'guest_house', 'Ghizer', 'Phander Valley', 36.1658, 72.9367, 'Phander, Ghizer',
    'A quiet motel above Phander Lake, on the road between Gilgit and Shandur.',
    p('Phander is a peaceful valley of willows and a clear blue lake on the Gilgit-Shandur road. This motel looks over the lake and is a good overnight stop for trout fishing and walks.', NOTE),
    ['parking', 'hot_water', 'restaurant', 'lake_view', 'mountain_view'],
    [['Double Room', 'double', 2, 8000, 8], ['Family Room', 'family', 4, 12000, 3]]],
  ['Rama Meadows Cottages', 'cottage', 'Astore', 'Rama Lake', 35.3550, 74.8170, 'Rama, Astore',
    'Cottages in the pine forest of Rama meadows, the start of the walk to Rama Lake.',
    p('Rama meadows, above Astore town, are surrounded by pine forest with views of Nanga Parbat\'s east side. Rama Lake is a short hike further up.', NOTE),
    ['parking', 'heating', 'hot_water', 'restaurant', 'mountain_view'],
    [['Cottage', 'cottage', 3, 9000, 6]]],
]

// [name, region, summary, description, services]
const AGENCIES = [
  ['Karakoram Trails Travel', 'Hunza', 'Small-group tours and treks in Hunza, Gojal and Gilgit, run by a local team.',
    p('Karakoram Trails Travel is a demo agency for this project. It runs road tours along the Karakoram Highway, cultural tours in Hunza, and treks to Fairy Meadows and Rakaposhi base camp.'),
    ['tours', 'trekking', 'transport', 'guides', 'accommodation']],
  ['Baltoro Horizons', 'Skardu', 'Skardu-based tours of Baltistan: Deosai, Shigar, Khaplu and the Baltoro region.',
    p('Baltoro Horizons is a demo agency for this project. It specialises in Baltistan: jeep safaris to Deosai, heritage stays in Shigar and Khaplu, and treks towards K2 base camp.'),
    ['tours', 'trekking', 'transport', 'camping', 'expeditions', 'photography_tours']],
]

// [title, agency index, price, days, departure (YYYY-MM-DD), seats, destinations[], summary, itinerary[[title, desc]], included[], excluded[]]
const STD_IN = ['Transport in a private car or coaster', 'Hotel stays (twin sharing)', 'Breakfast and dinner', 'Local tour guide', 'Fuel, tolls and parking']
const STD_OUT = ['Lunch and drinks', 'Entry tickets to forts and parks', 'Personal expenses and tips', 'Travel insurance']
const PACKAGES = [
  ['Hunza Valley Explorer', 0, 45000, 5, '2027-05-10', 20, ['Karimabad', 'Baltit Fort', 'Altit Fort', 'Attabad Lake', 'Passu Cones', 'Hunza Valley'],
    'Five days in Hunza from Gilgit: forts, Attabad Lake, Passu Cones and Eagle\'s Nest sunrise.',
    [['Gilgit to Karimabad', 'Pick-up in Gilgit, drive the Karakoram Highway with a stop at the Rakaposhi viewpoint. Evening in Karimabad bazaar.'],
      ['Baltit and Altit forts', 'Guided visits to the 700-year-old Baltit Fort and Altit Fort with its royal garden. Sunset at Eagle\'s Nest, Duikar.'],
      ['Attabad Lake and Passu', 'Boat ride on Attabad Lake, cross into Gojal, see the Passu Cones and the Hussaini suspension bridge.'],
      ['Free day in Hunza', 'Optional walk to the Ultar glacier viewpoint or time in Karimabad.'],
      ['Return to Gilgit', 'Drive back to Gilgit for onward travel.']], STD_IN, STD_OUT],
  ['Skardu & Deosai Adventure', 1, 55000, 7, '2027-07-12', 18, ['Skardu', 'Shangrila Resort', 'Satpara Lake', 'Deosai National Park', 'Shigar Fort', 'Basho Valley'],
    'A week in Baltistan: Shangrila, Satpara, a jeep safari across the Deosai plains, and Shigar Fort.',
    [['Arrive in Skardu', 'Arrival by air or road, transfer to the hotel, evening at Skardu bazaar.'],
      ['Shangrila and Upper Kachura', 'Visit Lower and Upper Kachura lakes and Shangrila Resort.'],
      ['Deosai jeep safari', 'Full day on the Deosai plains via Satpara Lake: Bara Pani, Sheosar Lake and wildflowers.'],
      ['Shigar Fort', 'Drive to Shigar, visit the restored fort and the Amburik mosque.'],
      ['Basho Valley', 'Jeep trip to the forests and meadows of Basho Valley.'],
      ['Cold desert and Manthal Buddha rock', 'Sarfaranga cold desert and the Manthal Buddha carving.'],
      ['Departure', 'Transfer for the flight or road journey home.']],
    [...STD_IN, 'Jeeps for Deosai and Basho', 'Deosai park entry'], ['Flights to Skardu', 'Lunch and drinks', 'Personal expenses and tips', 'Travel insurance']],
  ['Grand Hunza & Skardu Tour', 0, 95000, 10, '2027-06-01', 16, ['Hunza Valley', 'Karimabad', 'Attabad Lake', 'Khunjerab Pass', 'Skardu', 'Shangrila Resort', 'Deosai National Park', 'Shigar Fort'],
    'The classic 10-day northern loop: Hunza, Khunjerab Pass at the China border, then on to Skardu and Deosai.',
    [['Gilgit to Hunza', 'Drive from Gilgit to Karimabad with the Rakaposhi viewpoint on the way.'],
      ['Hunza forts', 'Baltit and Altit forts, Eagle\'s Nest sunset.'],
      ['Khunjerab Pass', 'Day trip past Attabad Lake and Sost to Khunjerab Pass (4,693 m), the China border.'],
      ['Passu and Gulmit', 'Passu Cones, Hussaini bridge and Gulmit village.'],
      ['Hunza to Skardu', 'Long scenic drive along the Indus via the Gilgit-Skardu road.'],
      ['Shangrila and Kachura', 'Lakes and resort around Kachura.'],
      ['Deosai plains', 'Jeep safari across Deosai to Sheosar Lake.'],
      ['Shigar Fort', 'Heritage visit and orchards of Shigar.'],
      ['Skardu at leisure', 'Satpara Lake and the cold desert.'],
      ['Departure', 'Fly out of Skardu or drive back.']],
    [...STD_IN, 'Jeeps for Deosai'], STD_OUT],
  ['Khunjerab Pass & Upper Hunza', 0, 52000, 6, '2027-06-20', 20, ['Khunjerab Pass', 'Passu Cones', 'Attabad Lake', 'Karimabad'],
    'Road trip to the world\'s highest paved border crossing, with nights in Gojal and Karimabad.',
    [['Gilgit to Karimabad', 'Karakoram Highway drive with viewpoints.'],
      ['Karimabad', 'Baltit Fort and the old bazaar.'],
      ['To Passu', 'Attabad Lake boat ride, Gulmit and Passu.'],
      ['Khunjerab Pass', 'Through Khunjerab National Park to the pass; look out for yaks and marmots.'],
      ['Borith Lake', 'Short walk to Borith Lake and the Passu glacier view.'],
      ['Return to Gilgit', 'Drive back to Gilgit.']],
    [...STD_IN, 'Khunjerab National Park entry'], STD_OUT],
  ['Fairy Meadows & Nanga Parbat View Trek', 0, 38000, 4, '2027-06-27', 14, ['Fairy Meadows'],
    'A short trek to Fairy Meadows and Beyal Camp for close views of Nanga Parbat.',
    [['Gilgit to Fairy Meadows', 'Drive to Raikot Bridge, jeep to Tatto, then a 2-3 hour walk to Fairy Meadows.'],
      ['Beyal Camp and viewpoint', 'Day hike to Beyal Camp and the Nanga Parbat viewpoint, back to Fairy Meadows.'],
      ['Free morning', 'Sunrise on Nanga Parbat, rest and photography.'],
      ['Return', 'Walk down to Tatto, jeep to Raikot and drive back to Gilgit.']],
    ['Jeep Raikot-Tatto and back', 'Cabin stays at Fairy Meadows', 'All meals on the trek', 'Trekking guide'], ['Porters (optional)', 'Personal gear', 'Travel insurance']],
  ['Hunza Cherry Blossom Tour', 0, 50000, 6, '2027-04-04', 20, ['Hunza Valley', 'Karimabad', 'Altit Fort', 'Attabad Lake'],
    'Spring in Hunza: apricot and cherry blossom over the villages, with snow still on the peaks.',
    [['Gilgit to Karimabad', 'Drive through the blossoming villages of Nagar and Hunza.'],
      ['Karimabad and Altit', 'Orchard walks below Altit Fort.'],
      ['Attabad Lake and Gulmit', 'Blossom in Gulmit and a boat ride on Attabad Lake.'],
      ['Nagar side', 'Viewpoints over Hunza from the Nagar side.'],
      ['Free day', 'Photography and local food.'],
      ['Return', 'Back to Gilgit.']], STD_IN, STD_OUT],
  ['Autumn Colours of Hunza & Ghizer', 0, 70000, 8, '2027-10-20', 16, ['Hunza Valley', 'Passu Cones', 'Phander Valley', 'Khalti Lake'],
    'Golden poplars of Hunza and the blue lakes of Ghizer at the best time for photography.',
    [['Gilgit to Hunza', 'Drive to Karimabad.'], ['Hunza in autumn', 'Forts and golden orchards.'], ['Gojal', 'Passu and Gulmit.'],
      ['Back to Gilgit', 'Afternoon in Gilgit.'], ['Gilgit to Khalti', 'Drive west along the Ghizer river to Khalti Lake.'],
      ['Phander Valley', 'Phander Lake and village walks.'], ['Phander to Gilgit', 'Return drive.'], ['Departure', 'Onward travel from Gilgit.']],
    STD_IN, STD_OUT],
  ['Baltistan Heritage by Air', 1, 110000, 5, '2027-08-09', 12, ['Skardu', 'Shigar Fort', 'Khaplu Palace', 'Shangrila Resort'],
    'Fly to Skardu and stay in the restored palaces of Shigar and Khaplu.',
    [['Fly to Skardu', 'Flight from Islamabad, transfer to Shangrila Resort.'],
      ['Shigar Fort', 'Drive to Shigar, night in the fort.'],
      ['Khaplu', 'Drive along the Shyok river to Khaplu Palace, Chaqchan mosque.'],
      ['Khaplu to Skardu', 'Manthokha waterfall on the way back.'],
      ['Fly home', 'Flight back to Islamabad.']],
    ['Return flights Islamabad-Skardu', 'Heritage hotel stays', 'Breakfast and dinner', 'Private car and guide'], ['Lunch and drinks', 'Personal expenses', 'Travel insurance', 'Flight changes due to weather']],
  ['Rama Lake & Astore Valley', 1, 40000, 4, '2027-07-24', 16, ['Rama Lake'],
    'A short trip to the forests and lake of Rama, on the quiet side of Nanga Parbat.',
    [['Gilgit to Astore', 'Drive along the Indus and up the Astore valley.'], ['Rama Lake', 'Jeep to Rama meadows and hike to Rama Lake.'],
      ['Astore villages', 'Optional drive towards Rupal for Nanga Parbat views.'], ['Return', 'Drive back to Gilgit.']],
    STD_IN, STD_OUT],
]

const addDays = (d, n) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x }

async function demoUser(name, email, roleName) {
  const role = await Role.findOne({ name: roleName })
  let u = await User.findOne({ email })
  if (!u) u = await User.create({ name, email, passwordHash: await bcrypt.hash('Demo12345', 12), role: role._id })
  return u
}

(async () => {
  await connectDB()
  await roleSvc.ensureDefaultRoles()
  const regions = Object.fromEntries((await Region.find()).map((r) => [r.name, r]))
  const dests = Object.fromEntries((await Destination.find()).map((d) => [d.name, d]))
  const imgs = (names, n = 4) => [...new Set(names.flatMap((x) => dests[x]?.images || []))].slice(0, n)
  const need = (name) => { if (!regions[name]) throw new Error(`Region ${name} missing - run seed-content.js first`); return regions[name]._id }

  // ---- Stays
  const owner = await demoUser('Demo Hotel Owner', 'owner@example.com', 'hotel_owner')
  for (const [name, type, region, near, lat, lng, address, summary, description, facilities, rooms] of STAYS) {
    const slug = slugify(name)
    const old = await Property.findOne({ slug })
    if (old) { await Room.deleteMany({ property: old._id }); await old.deleteOne() }
    const prop = await Property.create({
      owner: owner._id, name, slug, type, region: need(region), summary, description, address, facilities,
      images: imgs([near]).length ? imgs([near]) : imgs(Object.values(dests).filter((d) => String(d.region) === String(need(region))).map((d) => d.name), 1), location: { type: 'Point', coordinates: [lng, lat] },
      priceFrom: Math.min(...rooms.map((r) => r[3])), status: 'published', verification: 'approved',
    })
    await Room.insertMany(rooms.map(([n, t, capacity, pricePerNight, totalUnits]) => ({ property: prop._id, name: n, type: t, capacity, pricePerNight, totalUnits, images: prop.images.slice(0, 1) })))
  }
  console.log(`Stays: ${STAYS.length} properties with rooms (owner login owner@example.com / Demo12345)`)

  // ---- Agencies + packages
  const agencies = []
  for (const [i, [name, region, summary, description, services]] of AGENCIES.entries()) {
    const user = await demoUser(`${name} (demo)`, `agency${i + 1}@example.com`, 'agency')
    const slug = slugify(name)
    await Agency.deleteOne({ $or: [{ slug }, { owner: user._id }] })
    agencies.push(await Agency.create({ owner: user._id, name, slug, summary, description, region: need(region), services, verification: 'approved', verifiedAt: new Date() }))
  }
  for (const [title, ai, price, days, dep, seats, dNames, summary, itin, included, excluded] of PACKAGES) {
    const slug = slugify(title)
    await TourPackage.deleteOne({ slug })
    const missing = dNames.filter((n) => !dests[n]); if (missing.length) console.log(`  (${title}: no destination ${missing.join(', ')})`)
    await TourPackage.create({
      agency: agencies[ai]._id, title, slug, summary, price, durationDays: days,
      description: p(summary, 'Prices are per person in PKR on twin sharing and are indicative for the 2027 season. Departure is from Gilgit unless stated, and the plan may change with weather and road conditions.'),
      images: imgs(dNames, 5), destinations: dNames.filter((n) => dests[n]).map((n) => dests[n]._id),
      departureDate: addDays(dep, 0), returnDate: addDays(dep, days - 1), maxCapacity: seats, availableSeats: seats,
      included, excluded, itinerary: itin.map(([t, d], k) => ({ day: k + 1, title: t, description: d })), status: 'published',
    })
  }
  console.log(`Tours: ${AGENCIES.length} verified agencies (agency1@example.com, agency2@example.com / Demo12345), ${PACKAGES.length} packages`)
  await mongoose.disconnect()
})().catch((e) => { console.error(e); process.exit(1) })
