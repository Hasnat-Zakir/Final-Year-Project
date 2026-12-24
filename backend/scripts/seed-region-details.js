// Fills in the long "About this region" text (history, places to visit, lakes, viewpoints, mountains,
// why it is famous, strategic importance) for the regions that only have a one-line summary.
// Regions that already have a full description (e.g. Hunza, Gilgit) are left alone unless you pass --force.
//   node scripts/seed-region-details.js [--force]
require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const Region = require('../src/models/Region');

const force = process.argv.includes('--force');
const p = (t) => `<p>${t}</p>`;
const h = (t) => `<h2>${t}</h2>`;

const TEXT = {
  skardu: [
    h('History'),
    p('Skardu is the historic capital of Baltistan, often called "Little Tibet" because of its Tibetan-style language, architecture and culture. It sits in a wide valley where the Indus River meets the Shigar River, surrounded by the Karakoram and Himalaya. For centuries the area was ruled by the local Maqpon dynasty, who built the Kharpocho Fort on a rock above the town. Baltistan was later brought under Dogra rule in the 1840s, and it became part of Pakistan\'s Gilgit-Baltistan after the 1947-48 liberation struggle. Before 1947 the valley was linked by trade routes to Ladakh and Kashmir, and many of its traditions, such as Balti food, dress and music, still reflect those connections.'),
    h('Places to visit, lakes and viewpoints'),
    p('Skardu is the main base for northern tourism. Its best-known lakes are Satpara Lake, which also supplies drinking water and power to the town, Upper Kachura Lake and Lower Kachura (Shangrila) Lake. Nearby are the Kharpocho Fort, the Manthal Buddha Rock carving, and the Katpana (Sarfaranga) Cold Desert, a stretch of sand dunes surrounded by snow-capped peaks. The Deosai National Park, one of the highest plateaus in the world at roughly 4,100 metres, is reached from here and is famous for wildflowers in summer, Sheosar Lake and the Himalayan brown bear. The Basho and Shigar valleys and many local viewpoints give wide views over the Indus valley.'),
    h('Mountains'),
    p('Skardu is surrounded by some of the highest mountains on earth. It is the starting point for expeditions to K2, Broad Peak, the Gasherbrum group and Masherbrum, and for treks over the Baltoro, Biafo and Hispar glaciers. Climbers and trekkers from all over the world fly to Skardu or travel by road before heading to the mountains.'),
    h('Why it is famous and its strategic importance'),
    p('Skardu is famous as the gateway to K2 and the Baltoro, for its lakes, cold desert and Deosai plains, and for its Balti culture. It is the main town of Baltistan, with an airport, hospitals, colleges and markets, so it is the economic and administrative centre for the districts around it. Its location near Ladakh and the Siachen and Kargil areas gives it strategic value, and the Skardu-Gilgit road and the airport keep Baltistan connected with the rest of Pakistan. Tourism, mountaineering, fruit and handicrafts are the main sources of income for local people.'),
  ],
  ghizer: [
    h('History'),
    p('Ghizer is the western district of Gilgit-Baltistan, a land of high valleys along the Ghizer River that connects Gilgit with Chitral. Historically it was made up of small princely states such as Punial, Yasin, Ishkoman and Gupis, each ruled by its own local family. The area was an important crossing for travellers, traders and armies moving between Gilgit, Chitral and the Wakhan corridor. It also played a part in the events of 1947, when the Gilgit Scouts and local people took control of the region and joined Pakistan. People here speak Khowar, Shina, Burushaski and Wakhi, which makes Ghizer one of the most linguistically varied parts of the country.'),
    h('Places to visit, lakes and viewpoints'),
    p('Ghizer is known for its clear lakes and meadows. Phander Lake and Khalti Lake are popular for their blue-green water and trout fishing, and the surrounding valleys are green with fields, poplar trees and orchards. Shandur Pass, at about 3,700 metres, links Ghizer with Chitral and hosts the famous Shandur Polo Festival every summer, often described as polo on the "roof of the world". Other places to see include the Yasin and Ishkoman valleys, Baha and Chatorkhand, and the high Karambar Lake in the Ishkoman area. Many small guest houses in Gupis, Phander and Gahkuch make it easy to stay.'),
    h('Mountains'),
    p('The district lies where the Hindu Kush, Karakoram and Hindu Raj ranges meet. High passes such as Shandur, Darkot and Broghil have long been used to reach Chitral and Afghanistan, and glaciers and snow peaks feed the rivers which run through the valleys.'),
    h('Why it is famous and its strategic importance'),
    p('Ghizer is famous for the Shandur Polo Festival, its lakes, trout rivers and peaceful villages, and for its mix of languages and traditions. Its location on the western edge of Gilgit-Baltistan makes it a gateway between Gilgit and Chitral and a neighbour of the Wakhan corridor of Afghanistan, which gives it importance for trade, travel and security. Better roads and tourism are slowly bringing new income to farming and livestock families here.'),
  ],
  astore: [
    h('History'),
    p('Astore is a green valley on the southern side of Gilgit-Baltistan, along the Astore River which joins the Indus. For centuries it was a small hill state ruled by local rulers before it came under Dogra rule in the nineteenth century. Its position on the old route to Kashmir over the Burzil Pass made it an important stop for travellers, traders and armies between Gilgit and Srinagar. After 1947 it became part of Pakistan\'s Gilgit-Baltistan and later its own district. The people mostly speak Shina and live by farming, livestock and seasonal work.'),
    h('Places to visit, lakes and viewpoints'),
    p('Astore is a quieter alternative to the busy tourist valleys. Rama Meadows and Rama Lake are green pastures with pine forest and views of Nanga Parbat. The Rupal Valley has the Rupal Face of Nanga Parbat, one of the highest mountain walls in the world, rising about 4,600 metres above the valley floor. Other well-known places include Tarashing, Minimarg, Gorikot, Chilim and the Deosai plains, which can also be reached from the Astore side. Many travellers come in summer for camping, trekking and photography.'),
    h('Mountains'),
    p('Nanga Parbat, at 8,126 metres the ninth highest mountain in the world, rises on the edge of the Himalaya above Astore and is known as the "Killer Mountain" because of the difficulty of its climbs. The valley also has many high passes and glaciers, and it lies at the point where the western Himalaya meets the Karakoram.'),
    h('Why it is famous and its strategic importance'),
    p('Astore is famous for Nanga Parbat and the Rupal Face, for Rama and Deosai, and for its cool, green summers. Its strategic importance comes from the Burzil route to Kashmir and its position close to the Line of Control, so the road to Astore is an important link between Gilgit, Skardu and the south. Tourism, potatoes, livestock and trekking services are the main sources of income.'),
  ],
  nagar: [
    h('History'),
    p('Nagar lies on the opposite bank of the Hunza River from Hunza. It was an independent princely state ruled by the Mir of Nagar, and for centuries Nagar and Hunza were neighbours and rivals as well as relatives. The state was well known for its forts and its control of mountain routes, and its rulers later became part of the Dogra and British arrangements in the region. The princely system ended in 1974. The people of Nagar speak Burushaski and Shina, and the district has its own food, music and traditions, with strong community ties.'),
    h('Places to visit, lakes and viewpoints'),
    p('Nagar offers some of the best close views of high mountains. Ghulmet and the Rakaposhi viewpoint are known for views of Rakaposhi, Diran and Golden Peak. Minapin and Hopper (Hoper) glaciers can be reached on foot from the village, and Rush Lake at a height of about 4,700 metres is among the highest lakes in Pakistan, reached by a trek with views of Rush Peak and Spantik. The old Nagar Khas has traditional houses and a former royal residence, and orchards in Pisan, Chalt and Sumayar bloom in spring.'),
    h('Mountains'),
    p('Rakaposhi (7,788 metres), Diran, Spantik and the Golden Peak all rise around Nagar. The Hispar Glacier, about 49 kilometres long, and the Hispar Pass join Nagar with the Biafo Glacier and Shigar on the Baltistan side, creating one of the world\'s great glacier treks.'),
    h('Why it is famous and its strategic importance'),
    p('Nagar is famous for Rakaposhi, Rush Lake, the Hopper and Hispar glaciers and its traditional villages. Strategically it sits along the Hunza River and the Karakoram Highway, and its high glacier passes link Gilgit with Baltistan, which made it important for local trade and defence. Farming, fruit, tourism and trekking are the main sources of income today.'),
  ],
  ghanche: [
    h('History'),
    p('Ghanche is the eastern district of Baltistan, centred on the Khaplu valley, one of the most important historic places in the region. Khaplu was ruled for centuries by the Yabgo dynasty, who built the Chaqchan Mosque in the fourteenth century and the Khaplu Palace (Khar), a beautiful building which has been restored as a heritage hotel and museum. Buddhism came to the area before Islam, and the mosques, khanqahs and old houses show a mix of Tibetan, Central Asian and Persian styles. The district later came under Dogra rule and became part of Pakistan after the 1947-48 war. People here speak Balti.'),
    h('Places to visit, lakes and viewpoints'),
    p('Khaplu Palace and the Chaqchan Mosque are the main historical sites. The Hushe Valley, at the end of the road, is the starting point for treks to the Masherbrum base camp, and the Gondogoro La route to K2. Other places to see are Saling, Thalle, Machulu, the Shyok River and the Kande valley with its orchards of apricot and apple. There are many small lakes and viewpoints along the Shyok and Hushe rivers, and the old bazaar in Khaplu is a pleasant place to walk.'),
    h('Mountains'),
    p('Ghanche is home to Masherbrum (7,821 metres), the Saltoro range, Chogolisa and many other peaks. The Siachen Glacier lies at the north-eastern edge of the district, and the Shyok River flows through it before joining the Indus.'),
    h('Why it is famous and its strategic importance'),
    p('Ghanche is famous for the Khaplu Palace, Chaqchan Mosque, Hushe valley and trekking to Masherbrum. Because it borders the Siachen and Ladakh areas along the Line of Control, it has very high strategic importance for the defence of Pakistan, and the road from Skardu to Khaplu is a main supply route. Local income comes from farming, fruit, tourism, trekking and work in the armed forces.'),
  ],
  shigar: [
    h('History'),
    p('Shigar is a narrow valley north-east of Skardu along the Shigar River. It was an independent small kingdom, ruled by the Amacha dynasty, who built the famous Shigar Fort (Fong-Khar) in the seventeenth century. Along with Khaplu and Skardu it later came under the Dogra rulers and then became part of Pakistan. The valley contains old mosques, such as the Amburiq Mosque and Khanqah-e-Maula, which show the blend of Tibetan and Persian styles in Balti architecture. The fort has been restored with the help of the Aga Khan Trust for Culture and is now a heritage hotel and museum.'),
    h('Places to visit, lakes and viewpoints'),
    p('Visitors can see the Shigar Fort, old mosques, the Chutron hot springs and traditional villages, as well as the Shigar and Braldu rivers and the cold desert dunes. The valley is also the entrance to Askole, the last village on the way to the Baltoro Glacier, and to the Basho and Hispar valleys. There are many small lakes and viewpoints from which the Karakoram can be seen in every direction.'),
    h('Mountains'),
    p('Shigar contains the road to K2 (8,611 metres), the second highest mountain in the world, as well as Broad Peak, the Gasherbrum peaks and the Trango Towers. The Baltoro Glacier, about 60 kilometres long, and the Biafo glacier are some of the longest glaciers outside the polar regions, and Concordia, where several glaciers meet, is known as the "throne room of the mountain gods".'),
    h('Why it is famous and its strategic importance'),
    p('Shigar is famous as the gateway to K2 and the Baltoro, and for Shigar Fort and its heritage. It is the only road approach to the base of K2 and the Concordia region, so it is important for national and international mountaineering, tourism and the national economy. Its people live from farming, fruit, guiding and portering for expeditions.'),
  ],
  kharmang: [
    h('History'),
    p('Kharmang is a long river valley in the south-east of Baltistan, where the Indus River enters Gilgit-Baltistan from Ladakh. It has been a route between Baltistan, Kargil and Ladakh for centuries, and the people share language, food and customs with their neighbours across the border. Local rulers built forts and watchtowers along the river, and old rock carvings and Buddhist remains can be found in the area. Many families here moved or were separated after 1947-48 when the Line of Control divided old trading and family routes. Kharmang is known for its brave and hospitable people who speak Balti.'),
    h('Places to visit, lakes and viewpoints'),
    p('Kharmang offers quiet scenery along the Indus and its side valleys, with villages, orchards and old forts such as Kharmang Fort. Places to visit include the Mantokha waterfall, the confluence of the Indus and the Kharmang River, and the old villages of Tolti, which have traditional houses and mosques. The valley is a calm and less visited place, good for photography, village walks and camping beside the river.'),
    h('Mountains'),
    p('The valley is enclosed by the Himalaya and Karakoram, and the Indus carves a deep gorge through the mountains as it flows westward towards Skardu. High passes and ridges separate it from Ladakh and from the Deosai plateau.'),
    h('Why it is famous and its strategic importance'),
    p('Kharmang is known for the Indus river valley scenery, its old forts and its strong Balti culture. It is strategically important because it borders Kargil in Ladakh along the Line of Control, and because the Indus enters Pakistan through this valley, so it is important for defence, water resources and future development of roads and tourism. Local income comes from farming, fruit, livestock and service in the armed forces.'),
  ],
  diamer: [
    h('History'),
    p('Diamer, with its headquarters at Chilas, is the southern gateway to Gilgit-Baltistan and sits on the Indus River along the Karakoram Highway. The district is full of ancient history: thousands of rock carvings and inscriptions in Brahmi, Kharosthi, Sogdian and other scripts at Chilas, Thalpan, Shatial and Hodar record the passage of Buddhist pilgrims, merchants and travellers on the old Silk Road branch from the first centuries onward. The valleys of Darel and Tangir were once centres of Buddhism, and later the area became part of the Dogra state before joining Pakistan. People mainly speak Shina and live in a tribal and traditional society.'),
    h('Places to visit, lakes and viewpoints'),
    p('Fairy Meadows is the most famous destination, a green meadow reached by a jeep road and trek from Raikot Bridge, with a close view of Nanga Parbat. Other attractions include the Chilas rock carvings, Babusar Pass (about 4,170 metres) which connects Diamer with the Kaghan valley, Babusar Top, the Raikot glacier, Beyal Camp, the Darel and Tangir valleys, and views of the Indus. The Diamer-Bhasha Dam, under construction on the Indus, is one of the largest projects in the country.'),
    h('Mountains'),
    p('Nanga Parbat (8,126 metres), the ninth highest mountain in the world, dominates the district. Diamer is also the point where the Himalaya, the Karakoram and the Hindu Kush ranges come close together near the Indus.'),
    h('Why it is famous and its strategic importance'),
    p('Diamer is famous for Fairy Meadows and Nanga Parbat, the Chilas rock art and the Babusar route. It is strategically important as the entrance to Gilgit-Baltistan from Khyber Pakhtunkhwa along the Karakoram Highway, and for the Diamer-Bhasha Dam, which will store water and produce electricity for the whole country. Tourism, agriculture and livestock are the main sources of income.'),
  ],
  'gupis-yasin': [
    h('History'),
    p('Gupis-Yasin is a high western district of Gilgit-Baltistan, formed from the upper part of the old Ghizer area, and it includes the Gupis, Yasin and Phander valleys. Yasin was once a small princely state, and its rulers controlled the passes that lead west to Chitral and north to the Wakhan corridor. Chiefs from Yasin and Gupis fought the armies of neighbouring states, and the valley saw fighting during the nineteenth century before coming under British and later Pakistani control. The people speak Khowar and Burushaski and have a strong tradition of poetry, music and polo.'),
    h('Places to visit, lakes and viewpoints'),
    p('This district is known for its blue-green lakes and green valleys. Khalti Lake and Phander Lake are the best-known stops on the way to Shandur, with trout fishing and camping beside the water. Yasin Valley has green fields, apricot orchards, rivers and mountain views, and the high Darkot Pass leads to the Wakhan side. Gupis and Phander have small guest houses and are good bases for trekking, fishing and cultural visits. The roads here are quiet and the scenery is mostly untouched.'),
    h('Mountains'),
    p('The district lies where the Hindu Kush and Karakoram meet, with the Hindu Raj range to the west. Glaciers and high peaks, together with passes such as Darkot (about 4,700 metres), feed the Yasin and Ghizer rivers.'),
    h('Why it is famous and its strategic importance'),
    p('Gupis-Yasin is famous for its lakes, its peaceful and unspoiled valleys and its Khowar and Burushaski culture. It is strategically important because of the high passes towards Chitral, Broghil and the Wakhan corridor of Afghanistan, which have long been used for trade, travel and defence. Farming, fruit, livestock and growing tourism provide most local income.'),
  ],
};

(async () => {
  await connectDB();
  for (const [slug, parts] of Object.entries(TEXT)) {
    const r = await Region.findOne({ slug });
    if (!r) { console.log(`${slug}: region not found, skipped`); continue; }
    // short demo text (a line or two) is replaced; a long description someone wrote is kept
    if (r.description && r.description.trim().length > 600 && !force) { console.log(`${slug}: already has a full description, left as it is`); continue; }
    r.description = parts.join('\n');
    await r.save();
    console.log(`${slug}: description added (${r.description.length} characters)`);
  }
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
