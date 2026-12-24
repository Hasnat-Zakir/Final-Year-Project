// Fills in the full article text for the 20 starter destinations: about/history, what to see and do,
// why it is famous / good to know, and cultural significance. Short demo text is replaced; a long text
// somebody wrote is kept unless you pass --force.     node scripts/seed-destination-details.js [--force]
require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const Destination = require('../src/models/Destination');

const force = process.argv.includes('--force');
const P = (t) => `<p>${t}</p>`;
const H = (t) => `<h2>${t}</h2>`;
const build = ({ about, see, famous }) => [H('About and history'), P(about), H('What to see and do'), P(see), H('Why it is famous and good to know'), P(famous)].join('\n');

const D = {
  'altit-fort': {
    summary: 'One of the oldest royal forts of Hunza, standing on a cliff above Altit village and the Hunza River.',
    about: 'Altit Fort is generally described as the oldest surviving monument in Hunza, with parts that are said to be around 900 years old. It was the home of the Mirs (rulers) of Hunza for many generations until they moved down to the newer Baltit Fort. The fort stands on a steep rock above the village of Altit, and its stone-and-timber rooms, narrow stairs and watchtower show the Tibetan-influenced style of the region. It was restored by the Aga Khan Trust for Culture and opened to visitors as a museum.',
    see: 'Walk through the old royal rooms, the audience hall and the Shikari tower, where the Mir\'s court watched over the valley. The Royal Garden Café below the fort has views of the Hunza River and of Ultar Sar and Rakaposhi. Altit village has narrow lanes, old houses and orchards, and it is only a short walk or drive from Karimabad. The fort is best seen with a local guide who explains its history.',
    famous: 'Altit Fort is famous as a symbol of the royal history of Hunza and for its careful restoration. It is usually visited together with Baltit Fort. Wear comfortable shoes because the paths are steep and the doorways are low, and check the opening hours locally because they change by season.',
    culture: 'The fort shows how the ruling family of Hunza lived, governed and defended the valley, and it keeps alive the building skills of the local Burusho craftsmen.',
  },
  'attabad-lake': {
    summary: 'A turquoise lake formed by a landslide in 2010 that now has boating along the Karakoram Highway.',
    about: 'Attabad Lake was created in January 2010 when a huge landslide near Attabad village blocked the Hunza River. The water rose behind the blockage and flooded villages and a long section of the Karakoram Highway, and many families had to leave their homes. The lake grew to about 21 kilometres in length. In 2015 a set of tunnels was opened that carry the highway beside the lake, which made travel between Hunza and the border easier again.',
    see: 'Take a boat ride across the lake, which has a deep turquoise colour framed by bare brown mountains, and enjoy the views from the shore and from the tunnels\' viewpoints. Local boatmen carry travellers and vehicles over the lake, and there are small restaurants and shops beside the water. Photographers like the early morning and late afternoon light.',
    famous: 'Attabad Lake is one of the best known places in Hunza, as a place of natural beauty that was born from a disaster. It is on the way to Passu, Sost and Khunjerab, so most travellers on the highway stop here. The water is cold and deep, so swimming is not recommended, and boat life jackets should always be worn.',
    culture: 'For local people the lake is a reminder of loss and resilience, since families rebuilt their lives and today many depend on its tourism for their income.',
  },
  'baltit-fort': {
    summary: 'The historic royal fort of Hunza above Karimabad, restored as a museum with views of Rakaposhi and Ultar Sar.',
    about: 'Baltit Fort rises above Karimabad and is about 700 years old in its oldest parts. For centuries it was the residence of the Mirs of Hunza, until the last ruler moved to a new palace in the 1940s. Local stories say that a Mir who married a princess from Baltistan brought craftsmen with her, which explains the Tibetan and Balti influence in the carved windows and wooden balconies. The fort was repaired in the 1990s with support from the Aga Khan Trust for Culture and it now serves as a museum.',
    see: 'Visit the museum rooms to see royal furniture, tools, photographs and the old kitchen, then climb to the roof for a wide view over Karimabad and the valley with Rakaposhi, Ultar Sar and Ladyfinger Peak. A walk through the old town below the fort takes you through restored lanes, craft shops and cafés. Allow at least two hours.',
    famous: 'Baltit is the most visited monument in Hunza and a key reason why people travel to Karimabad. Entry is by ticket and photography rules may vary inside the museum, so ask at the gate. It pairs naturally with Altit Fort, and visits in spring, when the apricots bloom, or in autumn, when the leaves turn gold, are the most memorable.',
    culture: 'Baltit Fort is the main symbol of Hunza\'s royal past and local identity, and it helps keep the story of the old Hunza State alive for new generations.',
  },
  'basho-valley': {
    summary: 'A green mountain valley near Skardu with streams, meadows and village life away from the main tourist route.',
    about: 'Basho is a quiet valley in the Skardu area, known to local people for its green slopes, small villages and streams. Like other Balti valleys, it has been farmed for centuries, with terraced fields of barley, wheat and potatoes and orchards of apricot and apple. Its position in the Karakoram means that glaciers and snow melt feed the streams that irrigate the fields.',
    see: 'Visitors come for day trips and short treks, to walk through the village paths, picnic beside the stream, and take photographs of the fields and the peaks above. It is a good place to experience everyday Balti life, and homestay-style guest houses are found in or near the valley. Roads can be rough, so ask in Skardu about the current condition and arrange a jeep.',
    famous: 'Basho is not a place for crowds, but for people who prefer peace and village scenery. Spring and summer are the best seasons, and in winter snow can close the road. Carry water, snacks and warm clothes, and ask the local guest house about walking routes.',
    culture: 'The valley\'s farming, food and hospitality reflect the Balti culture of Baltistan, in which families share work in the fields and at harvest.',
  },
  'deosai-national-park': {
    summary: 'The "Land of Giants": one of the highest plateaus in the world, with wildflowers, Sheosar Lake and Himalayan brown bears.',
    about: 'Deosai National Park lies between Skardu and Astore on a high plateau with an average height of about 4,100 metres, which makes it one of the highest plateaus in the world after the Tibetan plateau. It was declared a national park in 1993 mainly to protect the Himalayan brown bear, which is critically endangered in Pakistan. The plateau is covered by snow for around seven to eight months of the year, and the road is normally open only in the summer.',
    see: 'The big attractions are Sheosar Lake, a wide blue lake at about 4,140 metres, and the plains covered with wildflowers in July and August. Look for marmots, Himalayan ibex, golden marmots and, with luck, a brown bear. Many visitors camp at Bara Pani or near Sheosar Lake, and enter from Skardu via Sadpara or from Astore via Chilim. A park entry fee applies, and a 4x4 jeep with an experienced driver is needed.',
    famous: 'Deosai is famous for its wide open landscapes, its sunsets and its night skies full of stars, and as one of the most important wildlife areas in Gilgit-Baltistan. The weather changes quickly and it can be very cold at night even in summer, so bring warm clothes, and respect the wildlife by not feeding or approaching animals and by taking all rubbish with you.',
    culture: 'Local people have used Deosai\'s summer pastures for grazing for generations, and today the area is also a symbol of the effort to protect Gilgit-Baltistan\'s wildlife.',
  },
  'fairy-meadows': {
    summary: 'A high green meadow at the foot of Nanga Parbat, reached by a jeep track and a forest trek from Raikot Bridge.',
    about: 'Fairy Meadows is a grassy plateau at around 3,300 metres in the Raikot area of Diamer district, directly below the northern face of Nanga Parbat (8,126 metres), the ninth highest mountain in the world. The name is said to have been given by early European climbers because of its beauty. For many years only mountaineers and local shepherds reached it, but it has now become one of the most popular tourist destinations in Pakistan.',
    see: 'The journey begins at Raikot Bridge on the Karakoram Highway, followed by a steep jeep track to Tato village and then a trek of about three to four hours through pine forest to the meadows. At the top you can see Nanga Parbat rising above the pine trees, and walk to Beyal Camp or the Raikot Glacier. Wooden huts and campsites offer accommodation. A longer trek leads to the Nanga Parbat base camp.',
    famous: 'Fairy Meadows is famous for the extraordinary view of Nanga Parbat, known as the Killer Mountain, and for its stars at night. The jeep track is narrow and dangerous, so use only experienced local drivers, and avoid the track in bad weather. The best months are May to September.',
    culture: 'The meadow is part of the traditional summer grazing lands of the people of Raikot and Tato, and tourism now supports many local families.',
  },
  'hunza-valley': {
    summary: 'A famous valley of orchards, old forts and views of Rakaposhi and the Karakoram giants.',
    about: 'Hunza Valley lies in the north of Gilgit-Baltistan along the Hunza River at about 2,400 metres. It was an independent princely state ruled by the Mirs of Hunza until 1974, and it sat on routes that connected South Asia, China and Central Asia. Today the Karakoram Highway runs through the valley and links it with the Khunjerab Pass and the border with China. The main language is Burushaski, with Wakhi spoken in the upper valley and Shina in some villages.',
    see: 'The main base is Karimabad, from where you can visit Baltit and Altit forts, the Eagle\'s Nest viewpoint, Ganish village, the Ultar and Hoper areas and the high valleys of Gulmit and Passu. Along the highway are Attabad Lake, the Passu Cones, Passu Glacier and the Hussaini suspension bridge. In spring the apricot blossom covers the valley, and in autumn the poplars turn golden.',
    famous: 'Hunza is famous for its scenery, peaceful villages, forts, high literacy, fruit and the hospitality of its people. Plan between April and October for the best weather, though autumn is the most colourful. There are hotels in every price range, from simple guest houses to Serena and other well-known hotels.',
    culture: 'Hunza has a strong cultural heritage of music, festivals, food, dress and local languages, and its people are known for community life and for protecting their traditions.',
  },
  karimabad: {
    summary: 'The main town of Hunza, with Baltit Fort above it, a busy bazaar and views of Rakaposhi and Ultar Sar.',
    about: 'Karimabad, formerly called Baltit, is the administrative and tourist centre of Hunza. The town was renamed in honour of Prince Karim Aga Khan, the spiritual leader of the Ismaili community, who is deeply respected in the valley. It sits on a slope above the Hunza River at about 2,400 metres, with Baltit Fort at its top and the peaks of Rakaposhi, Ultar Sar, Ladyfinger and Golden Peak in view.',
    see: 'Visit Baltit Fort and the old town, the Karimabad bazaar for dry fruit, apricot products, gemstones, handicrafts and woollen caps, and the Eagle\'s Nest viewpoint at Duikar, a popular place to watch the sunset. Altit Fort, Ganish village and the Ultar meadow trek are all close by. Cafés and guest houses with mountain views line the main road.',
    famous: 'Karimabad is famous as the heart of Hunza, a place where visitors can stay in comfort and still be close to history and mountains. It is busiest from May to October. In winter many hotels close, and it can be very cold, but the snow views are beautiful.',
    culture: 'The town is a centre of Ismaili community life, education and local crafts, and it hosts festivals, music evenings and the apricot blossom celebrations.',
  },
  'khalti-lake': {
    summary: 'A clear mountain lake on the Ghizer River in Gupis, well known for trout fishing and quiet scenery.',
    about: 'Khalti Lake lies in the Gupis area of Gupis-Yasin district, along the road from Gilgit towards Phander and Shandur. It is fed by the Ghizer River and surrounded by farmland, poplar trees and bare mountain slopes. The district was once a group of small princely states, and the lake is part of the landscape that has supported farming and fishing communities for generations.',
    see: 'The lake is known for its clear water, for trout fishing in the river and lake, and for its peaceful picnic spots. Fishing requires a permit from the local fisheries department, which you can ask about in Gupis or Phander. It is a good place for a break on the way to Phander Lake and the Shandur Pass, and a few guest houses and camping spots are nearby.',
    famous: 'Khalti Lake is famous for trout and for the quiet scenery of the Ghizer valley, which is less crowded than Hunza or Skardu. Spring to autumn is the best time to visit, and the road in winter can be affected by snow. Carry some cash and snacks because shops are few.',
    culture: 'Local families rely on farming and livestock, and visitors find simple village hospitality and the Khowar and Burushaski languages here.',
  },
  'khaplu-palace': {
    summary: 'The restored royal palace of the Yabgo rulers of Khaplu, now a heritage hotel and museum with Tibetan and Mughal style.',
    about: 'Khaplu Palace, also called Khaplu Khar, was built in the nineteenth century by the Raja of Khaplu, from the Yabgo dynasty who ruled the valley for centuries. Its design combines Tibetan, Kashmiri and Mughal ideas, with wooden balconies, carved windows and a central courtyard. It was restored by the Aga Khan Cultural Service Pakistan and now works as a heritage hotel, restaurant and museum.',
    see: 'Visit the palace rooms and museum, the gardens and the old bazaar below it. The Chaqchan Mosque, built around the fourteenth century, is nearby and is one of the finest old mosques of Baltistan, with a blend of Tibetan, Persian and Kashmiri styles. From Khaplu you can go to the Hushe Valley, Saling, Thalle and the banks of the Shyok River.',
    famous: 'Khaplu Palace is famous as one of the best restored historic buildings in Gilgit-Baltistan and as a symbol of Balti culture. It is about three hours from Skardu by road. Rooms in the palace need advance booking in summer.',
    culture: 'The palace and the Chaqchan Mosque represent Baltistan\'s mixed Buddhist, Islamic and Central Asian history, and they keep local woodwork and building traditions alive.',
  },
  'khunjerab-pass': {
    summary: 'The Pakistan-China border pass at about 4,700 metres, one of the highest paved border crossings in the world.',
    about: 'Khunjerab Pass lies at about 4,693 metres on the Karakoram Highway between Pakistan and China, and it is one of the highest paved international border crossings in the world. The highway, built jointly by Pakistan and China and finished in 1978, follows part of the old Silk Road. The pass leads from Sost in Hunza to Tashkurgan in the Xinjiang region of China, and today it carries trade, travellers and the China-Pakistan Economic Corridor.',
    see: 'The drive from Sost passes through Khunjerab National Park, where there is a chance of seeing Marco Polo sheep, ibex, marmots and even snow leopards, though the leopards are rare. At the top you can stand beside the border gate and the Pakistan-China friendship monument, surrounded by bare, snowy peaks. Foreign visitors need permits and should check the rules at Sost.',
    famous: 'Khunjerab is famous for its height, for the border with China and for the beauty of the road. The pass is normally open between roughly April and November, and closes in winter. The air is thin at this altitude, so move slowly, drink water and carry warm clothes.',
    culture: 'The pass has linked Hunza with Central Asia for centuries, and it still brings traders, travellers and ideas into Gilgit-Baltistan.',
  },
  'manthoka-waterfall': {
    summary: 'A tall waterfall near Mantokha village in the Kharmang valley, set among rocks and orchards beside the road.',
    about: 'Mantokha (Manthoka) Waterfall is in the Kharmang district of Baltistan, in a quiet valley where the Indus and its tributaries run through steep rock walls. Water from the mountains drops over a high cliff close to the village, making a spray that can be seen from a distance. Kharmang is a remote area that borders Ladakh, and many travellers pass through it on routes along the Indus.',
    see: 'Stop at the base of the waterfall for photographs and a picnic, and visit the village below, which has farms, apricot trees and simple houses. The waterfall is at its fullest in late spring and summer, when the snow melts. Other sights in Kharmang include old forts, rock carvings and the river banks.',
    famous: 'Manthoka is known as one of the most beautiful waterfalls of Baltistan, and for the quiet, unspoiled landscape around it. Roads in Kharmang can be rough, so check conditions in Skardu before travelling, and bring food and fuel since services are limited.',
    culture: 'The surrounding villages keep alive Balti language, food and hospitality, and local people welcome visitors to their homes.',
  },
  'naltar-valley': {
    summary: 'A pine-forest valley near Gilgit, known for its colourful Naltar Lakes and for skiing in winter.',
    about: 'Naltar is a high valley about 35 kilometres from Gilgit, reached by a rough jeep road through the Naltar River gorge. The valley is covered with pine forest and meadows, and it lies at about 2,800 metres. It has long been used as a summer pasture by local herders, and it also has a small ski resort run by the Pakistan Air Force, where national ski competitions are held.',
    see: 'The famous attractions are the Naltar Lakes, especially Satrangi Lake with its changing blue and green colours, Bashkiri Lake and Bashkiri Top. There are pine forests, meadows and short treks, and in winter the valley becomes a ski and snow destination. Many travellers stay overnight in guest houses and cottages in Naltar Bala.',
    famous: 'Naltar is famous for its colourful lakes, deep pine forests and for being one of the few places in Pakistan where people can ski. A 4x4 jeep is required for the final section, and the road can close in heavy snow. June to September is the best season for hiking, and January and February for skiing.',
    culture: 'Naltar has long been part of the summer life of Gilgit\'s farming communities, and it is now also a centre for winter sports in the region.',
  },
  'passu-cones': {
    summary: 'The jagged Cathedral peaks above Passu village, with the Passu Glacier and the suspension bridges nearby.',
    about: 'The Passu Cones, also called the Passu Cathedral or Tupopdan, are a row of sharp pyramid-shaped peaks of about 6,100 metres that rise above Passu village in upper Hunza. They are one of the most photographed mountain views along the Karakoram Highway. Passu village sits on the Hunza River, with the Passu Glacier flowing from the mountains almost to the road.',
    see: 'Walk to the Passu Glacier and the glacier viewpoint, cross the famous Hussaini suspension bridge and the Passu suspension bridges over the river, and visit Borith Lake, which is a short drive away. Passu has guest houses with direct views of the cones, and treks lead to the Passu Glacier, Yunz and Shimshal valleys.',
    famous: 'The Passu Cones are famous as an icon of Hunza and Gilgit-Baltistan. The glacier walks are best in the summer and early autumn, and the bridges should be crossed carefully because they are narrow and move in the wind. Always follow guides on glaciers.',
    culture: 'Passu is a Wakhi community, and the village keeps its own language, music and food, which visitors can enjoy in local guest houses.',
  },
  'phander-valley': {
    summary: 'A peaceful valley in Ghizer with a blue-green lake, trout streams and green fields on the way to Shandur.',
    about: 'Phander is a valley in the Ghizer area on the road between Gilgit and the Shandur Pass. The Ghizer River flows through it, and the valley is known for its wide green fields, willows and poplars and for Phander Lake, which has bright blue-green water that reflects the mountains. The area is part of a historic route used for centuries by travellers between Gilgit and Chitral.',
    see: 'Visit Phander Lake, fish for trout in the river, and walk through the village and fields. Guest houses and camping sites around the lake offer comfortable stays. Phander is also a common overnight stop for people going to the Shandur Polo Festival, held every summer on the Shandur Pass about 100 kilometres away.',
    famous: 'Phander is known for its calm, its clear water and the quality of its trout, and it is often called one of the prettiest places in Ghizer. The best months are May to October. Fishing needs a permit, which your guest house can arrange.',
    culture: 'The valley\'s farming, hospitality and Khowar and Shina traditions give visitors a view of everyday life in the western part of Gilgit-Baltistan.',
  },
  'rama-lake': {
    summary: 'A lake at about 3,500 metres above Rama Meadows in Astore, with views of Nanga Parbat.',
    about: 'Rama Lake lies above Rama Meadows in the Astore valley, in a forested area at about 3,500 metres. The lake is fed by melting snow and glaciers, and in clear weather it reflects the peaks of the Himalaya and Nanga Parbat. Rama is also a historic summer grazing area and a stopping place for travellers moving between Astore, Deosai and Kashmir.',
    see: 'Most visitors stay in Rama Meadows, where there are hotels, cottages and camping sites, and take a short walk or horse ride up to the lake. The area has pine forest, flowers in summer and views over the Astore valley. Rama can be combined with a visit to Deosai plains and the Rupal Valley.',
    famous: 'Rama is famous for its fresh air, its green meadows and the lake. The best months are June to September, and nights are cold even in summer. The road from Astore is steep and unpaved in places, so a jeep is recommended.',
    culture: 'Astore\'s Shina-speaking communities have used these pastures for centuries, and today tourism brings new work to the families of Rama and Astore.',
  },
  'satpara-lake': {
    summary: 'A large lake near Skardu that supplies the town with water and offers boating and mountain views.',
    about: 'Satpara Lake lies about eight kilometres from Skardu at about 2,600 metres, in a valley fed by the Satpara stream. A dam, completed in 2013, enlarged the lake to supply water to Skardu and to generate electricity, and it is now one of the main sources of both for the town. Before the dam, a smaller lake was already a favourite place for picnics.',
    see: 'Boating, picnics, photography and short walks around the lake are the main activities. A viewpoint above the lake gives a wide view of the water and the mountains behind. Satpara village and the road to Deosai start from here, so it is often combined with a trip to the national park.',
    famous: 'Satpara is famous as the easiest lake to reach from Skardu, a good place to spend a few hours on your first day. It is at its best in spring and autumn, and in winter the surface can freeze. Respect local rules on waste, because the lake is also a drinking-water source.',
    culture: 'For Skardu\'s residents the lake is a place for family outings and a vital source of water and power.',
  },
  'shangrila-resort': {
    summary: 'The famous red-roofed resort on Lower Kachura Lake near Skardu, known as "Heaven on Earth".',
    about: 'Shangrila Resort stands beside Lower Kachura Lake, about 25 kilometres from Skardu. It was built in the 1980s and named after the fictional paradise in James Hilton\'s novel Lost Horizon. The resort\'s Chinese-style red roofs, gardens and blue lake have become one of the most famous images of Skardu and of Gilgit-Baltistan.',
    see: 'Stay or have lunch at the resort, walk around the lake, take photographs, and go boating. The nearby Upper Kachura Lake is reached by a short walk or drive, and the area is rich in apple and apricot orchards. In autumn, the trees around the lake turn red and gold.',
    famous: 'Shangrila is famous for its setting and as a symbol of tourism in Baltistan. Rooms are in demand in summer, so book early. Even if you do not stay, you can visit the grounds, and the café has a good view.',
    culture: 'The resort has helped make Skardu known across Pakistan and abroad, and it provides jobs and markets for local families.',
  },
  'shigar-fort': {
    summary: 'Fong-Khar, the "Palace on the Rock": a 17th-century royal fort in Shigar, restored as a heritage hotel and museum.',
    about: 'Shigar Fort, called Fong-Khar in the Balti language, means "Palace on the Rock". It was built in the seventeenth century for the Amacha rulers of Shigar, and for centuries it served as the royal residence. Its walls are made of stone and mud with timber beams, and the fort mixes Tibetan, Kashmiri and Central Asian styles. The Aga Khan Cultural Service Pakistan restored it, and it now works as a museum and a heritage hotel.',
    see: 'Tour the old royal rooms, the audience hall and the garden with fruit trees, and see the Amburiq Mosque and Khanqah-e-Maula in Shigar town. Shigar is also the road to Askole and the Baltoro Glacier, and many expeditions to K2 pass through here. Nearby you can find the Chutron hot springs and the cold desert.',
    famous: 'Shigar Fort is famous as one of the best examples of heritage restoration in Pakistan, and as a base for the trek to K2. It is about two hours from Skardu, and it is a good overnight stop before or after a long journey.',
    culture: 'The fort is a living reminder of the Amacha dynasty and Balti building traditions, and its restoration trained local craftsmen in woodwork and stonework.',
  },
  skardu: {
    summary: 'The main town of Baltistan, at the meeting of the Indus and Shigar rivers and the gateway to K2 and Deosai.',
    about: 'Skardu lies at about 2,230 metres in a wide valley where the Shigar River joins the Indus. It is the main town of Baltistan, sometimes called Little Tibet because of its language and culture. For centuries it was ruled by the Maqpon dynasty, who built Kharpocho Fort on the rock above the town. After 1947 it became part of Pakistan\'s Gilgit-Baltistan, and today it has an airport, a college, hospitals and a busy bazaar.',
    see: 'Visit Kharpocho Fort, Satpara Lake, Upper and Lower Kachura lakes, Shangrila Resort, the Manthal Buddha Rock carving and the Katpana Cold Desert. Deosai National Park, Shigar and Khaplu are all within a day trip, and Skardu is also the starting point for expeditions to K2, Broad Peak, the Gasherbrums and Masherbrum.',
    famous: 'Skardu is famous as the gateway to the highest mountains on earth and for its lakes and desert. The best time is May to October. The road from Gilgit takes about seven to eight hours and flights from Islamabad depend on the weather. Book hotels in advance for summer.',
    culture: 'Skardu is the centre of Balti culture, with its language, food such as mamtu and chapshuro, music, polo and festivals.',
  },
};

(async () => {
  await connectDB();
  for (const [slug, d] of Object.entries(D)) {
    const x = await Destination.findOne({ slug });
    if (!x) { console.log(`${slug}: not found, skipped`); continue; }
    if ((x.description || '').trim().length > 600 && !force) { console.log(`${slug}: already has a full article, left as it is`); continue; }
    x.description = build(d);
    if (d.culture && (!x.culturalSignificance || x.culturalSignificance.trim().length < 400 || force)) x.culturalSignificance = P(d.culture);
    if (!x.summary || !x.summary.trim()) x.summary = d.summary;
    await x.save();
    console.log(`${slug}: article added`);
  }
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
