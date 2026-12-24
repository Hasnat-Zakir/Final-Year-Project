// Adds the festivals of Gilgit-Baltistan that are not in the Festivals category yet (Navroz, Shandur Polo and Mayphung already exist).
// node scripts/seed-festivals.js
require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const Cat = require('../src/models/CulturalCategory');
const Art = require('../src/models/CulturalArticle');
const Region = require('../src/models/Region');

const SRC = 'Compiled from the Gilgit-Baltistan tourism department listings and local knowledge; dates change every year, so check before travelling.';
const f = (title, slug, summary, a, b, c, facts, regions, poloPics) => ({ title, slug, summary, regions, poloPics, facts, body: `<h2>About the ${title}</h2><p>${a}</p><h2>When and Where</h2><p>${b}</p><h2>What Visitors Can See and Do</h2><p>${c}</p>` });

const FESTIVALS = [
  f('Ginani Festival', 'ginani-festival', 'The harvest festival of Hunza, celebrated with feasts, music and dance when the first crops are gathered.',
    'Ginani is the traditional harvest festival of the Burusho people of Hunza. It is a way of thanking the land and the community for the first grain of the year, and it goes back many generations. Farmers, families and neighbours come together to celebrate that the hard work of the season has been rewarded.',
    'It is held in the villages of Hunza and Nagar in the summer, around the time of the grain harvest. The exact date follows the ripening of the crops and is decided by the elders of each village.',
    'Visitors can see traditional dances to the sound of the drum and the surnai, sample dishes of fresh local produce and hear Burushaski folk songs. Villagers wear their traditional dress and shared meals are an important part of the day.',
    [['Season', 'Summer (harvest time)'], ['Place', 'Hunza and Nagar valleys'], ['Community', 'Burusho']], ['hunza', 'nagar']),
  f('Jashn-e-Baharan', 'jashn-e-baharan', 'The spring festival of Gilgit-Baltistan that celebrates the blossoming of apricot and cherry trees.',
    'Jashn-e-Baharan means "celebration of spring". It welcomes the end of the long, cold winter, when the valleys turn white and pink with fruit blossom. It is both a cultural festival and a tourist event, and it shows the connection between the people of the mountains and their orchards.',
    'It is celebrated in March and April in the valleys of Hunza, Nagar, Gilgit and Skardu, depending on when the blossom opens at each height.',
    'Visitors can walk through orchards in bloom, watch folk music and dance, enjoy local food and crafts stalls and take photographs of the blossom against the snowy peaks. Many people combine the visit with Karimabad and Altit.',
    [['Season', 'Spring (March to April)'], ['Place', 'Hunza, Nagar, Gilgit, Skardu']], ['hunza', 'nagar', 'gilgit', 'skardu']),
  f('Babusar Polo Festival', 'babusar-polo-festival', 'A summer polo festival at Babusar Top, one of the highest polo grounds in the region.',
    'Polo is known as "the game of kings" in the mountains and has been played in the north for centuries. The Babusar Polo Festival brings teams from Diamer and from the neighbouring valleys to play free-style polo on a high meadow near the Babusar Pass, on the road between Kaghan and Chilas.',
    'It is held in summer on the Babusar Top, at an altitude of about 4,170 metres, when the pass is open and the snow has melted. The ground is far from the villages, so visitors usually come by road from Chilas or from the Kaghan side.',
    'There are polo matches played with drums and pipes, traditional music, local food and a lively crowd of villagers and tourists. The pass itself offers wide views toward Nanga Parbat.',
    [['Season', 'Summer'], ['Place', 'Babusar Top, Diamer']], ['diamer'], true),
  f('Jashn-e-Ghanche', 'jashn-e-ghanche', 'A cultural and tourism festival of the Ghanche district in Baltistan, held around Khaplu.',
    'Jashn-e-Ghanche brings together the culture of the Khaplu valley, one of the most beautiful places in Baltistan. The festival shows the music, handicrafts, food and sports of the district, and it encourages visitors to explore Ghanche and its old palaces and mosques.',
    'It is held in summer in Khaplu, the main town of Ghanche district. Programmes may also include the nearby villages and the shore of the Indus.',
    'Visitors can enjoy Balti folk songs and dances, local polo and archery, stalls of apricot products and woodwork, and tours of the Khaplu Palace and the Chaqchan Mosque.',
    [['Season', 'Summer'], ['Place', 'Khaplu, Ghanche']], ['ghanche']),
  f('Baba Ghundi Festival', 'baba-ghundi-festival', 'A religious and cultural gathering at the shrine of Baba Ghundi in the Chapursan valley of Gojal.',
    'Baba Ghundi is a revered saint of the Wakhi people, and his shrine in the Chapursan valley is a place of pilgrimage. The festival is celebrated by the Wakhi community and the families of Gojal to remember the saint and to thank him for the harvest.',
    'It takes place in Chapursan valley in upper Hunza, usually in autumn, after the crops have been collected. Chapursan is among the most remote and beautiful valleys of Gojal and is reached by a mountain road from Sost.',
    'Visitors can see Wakhi music with the rubab, traditional dances, and a communal feast. It is also a chance to see the lifestyle of high-altitude farming families who keep yaks and sheep.',
    [['Season', 'Autumn'], ['Place', 'Chapursan valley, Gojal (upper Hunza)'], ['Community', 'Wakhi']], ['hunza']),
  f('Thumushaling Festival', 'thumushaling-festival', 'A traditional Shina festival that marks the end of the harvest and the beginning of winter.',
    'Thumushaling, also known as Taleno in some valleys, is an old festival of the Shina-speaking communities. It marks the point in the year when the crops have been gathered and the families prepare for the long winter, and it has roots in pre-Islamic customs of the mountains.',
    'It is celebrated in Gilgit, Astore, Diamer and Ghizer in late autumn and early winter, with dates differing between valleys.',
    'Families clean and prepare their houses, share special meals and the first fruit of the harvest with neighbours, and gather in the evening for songs, dance and stories around the fire.',
    [['Season', 'Late autumn to winter'], ['Place', 'Gilgit, Astore, Diamer'], ['Community', 'Shina']], ['gilgit', 'astore', 'diamer']),
  f('Takhum Raizi Festival', 'takhum-raizi-festival', 'The seed-sowing festival of Hunza, celebrated at the start of the farming year.',
    'Takhum Raizi, sometimes called the Beganic festival, is a spring festival that marks the beginning of sowing. It is a very old celebration of Hunza, in which the community asks for a good harvest before the first seeds are planted in the terraced fields.',
    'It is celebrated in early spring in the villages of Hunza when the snow has melted and the soil can be worked.',
    'The ceremony includes a symbolic first sowing, special dishes and prayers, followed by music and dance. It is a good opportunity to see how traditional agriculture still follows the old calendar.',
    [['Season', 'Early spring'], ['Place', 'Hunza valley'], ['Community', 'Burusho']], ['hunza']),
  f('Nasalo Festival', 'nasalo-festival', 'An autumn feast of the Shina and Burusho people, when animals are slaughtered and the meat is stored for winter.',
    'Nasalo is a traditional custom of the mountain communities. Before winter closes the passes, families slaughter livestock and dry and store the meat, and neighbours share the fresh meat and a festive meal. The feast makes sure that every household has food for the cold months.',
    'It is celebrated in late autumn in many villages of Gilgit, Hunza, Nagar and Diamer, and the timing follows the first snow.',
    'Visitors may be invited to the shared meals of dishes such as harissa-style meat stews, hand-made breads and dried meat. Families meet, exchange gifts and dance in the evening.',
    [['Season', 'Late autumn'], ['Place', 'Gilgit, Hunza, Nagar, Diamer']], ['gilgit', 'hunza', 'nagar', 'diamer']),
  f('Naltar Ski Festival', 'naltar-ski-festival', 'A winter sports festival with skiing and snowboarding in the Naltar valley near Gilgit.',
    'The Naltar valley, about 35 kilometres from Gilgit, has one of the best ski slopes in Pakistan and is the home of the national ski team. The ski festival uses the long powder-snow season to present winter sports and to attract visitors in the cold months.',
    'It is held in winter, usually in January or February, at the Naltar ski resort at a height of about 2,800 to 3,000 metres. The road is a rough jeep track, so a local driver is recommended.',
    'Visitors can watch or join in ski races, try snowboarding and sledding, and take photographs of the coloured lakes and pine forest under snow.',
    [['Season', 'Winter (January to February)'], ['Place', 'Naltar valley, near Gilgit']], ['gilgit']),
  f('Sevendays Winter Feast', 'sevendays-winter-feast', 'A week-long winter celebration in which families and villages share food, music and visits.',
    'The Sevendays Winter Feast is a community celebration held when the mountain valleys are cut off by snow and people have more time to spend together. For a week neighbours visit each other, share meals and keep the traditions of hospitality alive.',
    'It is held in winter in the villages of Gilgit-Baltistan, with variations in different valleys. Each community decides the days according to its own custom.',
    'Visitors can see traditional winter dishes, folk music evenings, indoor games and storytelling by the fireplace, and can learn how mountain villages live through the long winters.',
    [['Season', 'Winter'], ['Place', 'Villages across Gilgit-Baltistan']], []),
  f('Khalti Ice Hockey Festival', 'khalti-ice-hockey-festival', 'A winter festival on the frozen Khalti Lake in Ghizer, where local teams play ice hockey.',
    'Khalti Lake in the Gupis valley freezes hard in winter, and the local people use the ice for sports. The ice hockey festival began as a village game and today attracts young players from Ghizer and neighbouring districts, as well as visitors who come to enjoy the winter scenery.',
    'It is held in winter, around January and February, at Khalti Lake near Gupis in the Ghizer district, when the ice is thick enough to be safe.',
    'Visitors can watch the matches, try skating, and enjoy cups of hot tea and local food by the lake. The frozen lake with the mountains around it is also a beautiful place for photography.',
    [['Season', 'Winter'], ['Place', 'Khalti Lake, Gupis, Ghizer']], ['ghizer', 'gupis-yasin']),
  f('Gilgit-Baltistan Independence Day', 'gilgit-baltistan-independence-day', 'The national celebration of 1 November, which marks the liberation of Gilgit-Baltistan in 1947.',
    'On 1 November 1947 the people and the Gilgit Scouts took control of Gilgit and decided to join Pakistan. Since then, 1 November is celebrated as Independence Day of Gilgit-Baltistan and it is one of the most important days in the region.',
    'The celebration is held across Gilgit-Baltistan on 1 November, with the main events in Gilgit city, at the Chinar Bagh and the polo ground, and in the district headquarters.',
    'There are flag-hoisting ceremonies, parades by the Scouts and the army, speeches, cultural programmes, polo matches and fireworks, and many families decorate their homes and shops with flags.',
    [['Date', '1 November'], ['Place', 'Gilgit and all districts']], ['gilgit']),
  f('Jashn-e-Azadi Polo Festival', 'jashn-e-azadi-polo-festival', 'A polo tournament played in Gilgit to celebrate the independence of Gilgit-Baltistan.',
    'The Jashn-e-Azadi Polo Festival joins two great traditions of the region, the love of polo and the pride in independence. Teams from different districts take part in free-style polo, in which there are few rules and the game is fast, noisy and exciting.',
    'It is held around Independence Day in late October and early November at the historic Shahi Polo Ground in Gilgit, one of the oldest polo grounds in the region.',
    'Spectators can watch matches with drum and surnai music, which sets the pace of the game, and meet players and horse owners. The tournament is open to the public and is among the best chances of seeing traditional polo.',
    [['Season', 'Autumn (around 1 November)'], ['Place', 'Shahi Polo Ground, Gilgit']], ['gilgit'], true),
  f('Sarfaranga Cold Desert Rally', 'sarfaranga-cold-desert-rally', 'A jeep and motorsport rally across the cold desert of Sarfaranga near Skardu.',
    'The Sarfaranga (Katpana) Cold Desert is a high-altitude desert of sand dunes at about 2,200 metres, surrounded by snowy mountains. The rally takes advantage of this unusual landscape for off-road driving and motorbike racing, and it is promoted as adventure tourism.',
    'It is held in Skardu in the cooler seasons, usually autumn, when the weather is dry and the roads are open.',
    'Visitors can watch jeep and bike races over the dunes, take camel and jeep rides, camp under the stars and combine the trip with Shangrila Resort, Deosai and Shigar.',
    [['Season', 'Autumn'], ['Place', 'Cold desert, Skardu']], ['skardu']),
  f('Silk Route Festival', 'silk-route-festival', 'A cultural festival that celebrates the old Silk Road and the Karakoram Highway through Gilgit-Baltistan.',
    'For centuries traders, monks and travellers crossed the mountains of Gilgit-Baltistan on the Silk Road, and rock carvings, forts and old routes still show this history. The Silk Route Festival honours this legacy and the cultures of the region and its neighbours, especially China.',
    'It is held in summer, usually in Gilgit and Hunza along the Karakoram Highway, as part of tourism promotion.',
    'Programmes include traditional music and dance of different valleys, handicraft and food stalls, exhibitions on history and trade, and tours to rock-carving sites such as Chilas and Hunza, and to the Khunjerab Pass.',
    [['Season', 'Summer'], ['Place', 'Gilgit and Hunza, along the Karakoram Highway']], ['gilgit', 'hunza']),
];

(async () => {
  await connectDB();
  const cat = await Cat.findOne({ slug: 'festivals' });
  const reg = Object.fromEntries((await Region.find().select('slug').lean()).map((r) => [r.slug, r._id]));
  const polo = (await Art.findOne({ slug: 'shandur-polo-festival' }).lean())?.images || [];
  let n = 0;
  for (const x of FESTIVALS) {
    if (await Art.findOne({ slug: x.slug })) { console.log('exists', x.slug); continue; }
    await Art.create({
      category: cat._id, title: x.title, slug: x.slug, summary: x.summary, body: x.body, images: x.poloPics ? polo : [],
      regions: x.regions.map((s) => reg[s]).filter(Boolean), facts: x.facts.map(([label, value]) => ({ label, value })),
      sources: SRC, needsReview: true, status: 'published', publishedAt: new Date(),
    });
    n++;
  }
  console.log('created', n);
  await mongoose.disconnect();
})();
