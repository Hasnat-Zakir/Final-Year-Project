// Gives every language article the same three-part layout as Shina (history & origin, where it is spoken,
// communities in Gilgit-Baltistan) and cleans stray citation text out of the Shina article.
// node scripts/seed-language-details.js
require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const Art = require('../src/models/CulturalArticle');
const Region = require('../src/models/Region');

const H = (t) => `<h2>${t}</h2>`;
const P = (t) => `<p>${t}</p>`;
const page = (a, b, c, n) => H(`History and Origin of ${n}`) + P(a) + H(`Where ${n} Is Spoken in the World`) + P(b) + H(`${n}-Speaking Communities in Gilgit-Baltistan`) + P(c);
const SRC = 'Compiled from published linguistic surveys and community knowledge; to be checked by an editor.';

const LANGS = {
  shina: {
    summary: 'A Dardic language of the Indo-Aryan family, widely spoken in Gilgit, Astore, Diamer and parts of Ghizer.',
    facts: [['Family', 'Indo-European, Indo-Aryan (Dardic branch)'], ['Main dialects', 'Gilgiti, Astori, Chilasi, Darel-Tangir, Kohistani; Gurezi and Drasi across the border'], ['Spoken in', 'Gilgit, Astore, Diamer, parts of Ghizer, Hunza and Nagar; Indus Kohistan; Gurez and Dras (Kashmir)'], ['Script', 'Adapted Perso-Arabic (Nastaliq) script; mainly an oral language'], ['Speakers', 'Roughly half a million to a million, the largest language group of the region']],
    regions: null,
    body: page(
      'Shina is an ancient language of the Dardic branch of the Indo-Aryan family, which belongs to the larger Indo-European family. Its roots lie in the mountains of the Karakoram, the Himalayas and the Hindu Kush. Over many centuries it developed through contact between mountain communities, trade routes, migrations and neighbouring cultures. Because the valleys are isolated from one another, several dialects grew up, each with its own pronunciation and vocabulary. Shina has been handed down mainly by oral storytelling, folk poetry, songs and daily speech. A written form came much later, using an adapted Arabic-based script.',
      'Shina is spoken mostly in northern Pakistan, in Gilgit-Baltistan and in parts of Khyber Pakhtunkhwa, including Indus Kohistan. It is also spoken in parts of Kashmir, such as Gurez, Dras and the Kishanganga valley. Regional varieties include Gilgiti, Astori, Chilasi and Gurezi, and they show the historical spread and cultural variety of the Shina-speaking people across the mountains of South Asia.',
      'Gilgit-Baltistan is one of the main homes of Shina, where it is part of everyday life and local identity. It is widely spoken in Gilgit, Diamer, Astore and parts of Ghizer, as well as in lower Hunza, Nagar and some areas of Baltistan. The language is closely tied to the region\'s folk music, poetry, storytelling, customs and history, and it keeps generations connected and preserves the cultural heritage of Shina-speaking communities.',
      'Shina'),
  },
  balti: {
    summary: 'A Tibetic language spoken in Baltistan, closely related to Ladakhi and to Old Tibetan.',
    facts: [['Family', 'Sino-Tibetan, Tibetic (Western Archaic Tibetan group)'], ['Main dialects', 'Skardu, Khaplu (Ghanche), Shigar, Kharmang and Purik varieties'], ['Spoken in', 'Skardu, Shigar, Ghanche and Kharmang; Kargil and Nubra in Ladakh (India)'], ['Script', 'Historically Tibetan script; today written in an Urdu-based Perso-Arabic script'], ['Speakers', 'Roughly four hundred thousand people']],
    regions: ['skardu', 'shigar', 'ghanche', 'kharmang'],
    body: page(
      'Balti belongs to the Tibetic group of the Sino-Tibetan family and is one of the most conservative living forms of Tibetan. It still keeps consonant clusters and sounds that were lost in modern Lhasa Tibetan, which makes it very interesting for linguists studying the history of the language. It came to Baltistan with Tibetan-speaking settlers and through the long political and trade links of the region with Ladakh and Tibet. After Islam spread into Baltistan, from about the fifteenth and sixteenth centuries, the language took many words from Persian, Arabic and later Urdu, while keeping its Tibetic core.',
      'Balti is spoken in Baltistan in Pakistan and across the Line of Control in the Kargil and Nubra areas of Ladakh, India, where related varieties are known as Purki. Small communities of Balti speakers also live in Gilgit, Islamabad, Karachi and other Pakistani cities, where many people moved for work and study.',
      'Balti is the main language of the divisions of Skardu, Shigar, Ghanche (Khaplu) and Kharmang, and it is used in homes, markets and local gatherings. Each valley has its own accent. The language is carried by its folk songs, the epic of King Gesar (Kesar), proverbs, wedding songs and the poetry of the region\'s Sufi tradition. Today it is written in a Perso-Arabic script, and local writers and cultural groups work to teach it to children and to publish books in it.',
      'Balti'),
  },
  burushaski: {
    summary: 'A language isolate with no proven relatives, spoken in Hunza, Nagar and Yasin.',
    facts: [['Family', 'Language isolate (not related to any other known language)'], ['Main dialects', 'Hunza (Kanjuti), Nagar and Yasin (Werchikwar)'], ['Spoken in', 'Hunza, Nagar, Yasin and Ghizer; small groups in Srinagar and other cities'], ['Script', 'Urdu-based Perso-Arabic script; also Latin for research'], ['Speakers', 'Roughly one hundred thousand people']],
    regions: ['hunza', 'nagar', 'gupis-yasin'],
    body: page(
      'Burushaski is a language isolate: despite many attempts, scholars have not been able to prove that it is related to any other language family. This makes it one of the most unusual languages in the world and a puzzle for historians. Some researchers think it is a survivor of a very old language of the region that existed before the Indo-Aryan and Iranian languages arrived. The Burusho people have kept it alive for centuries mostly through oral history, songs and poems. The language has noun classes, a complicated verb system and a number system based on twenty, features that are rare in the surrounding languages.',
      'Burushaski is spoken almost only in northern Pakistan. It has three main dialects: the Hunza and Nagar dialect on the two sides of the Hunza river, and Werchikwar in the Yasin valley. A small community of speakers also lives in the Srinagar region of Kashmir, and many families have moved to Gilgit, Islamabad and Karachi. The language is taught and studied by linguists in Europe, Asia and North America.',
      'In Gilgit-Baltistan the language is the heart of Burusho identity. It is spoken in the villages of Karimabad, Aliabad, Ganish, Altit and Baltit in Hunza, in the villages of Nagar around Hispar and Hoper, and in Yasin and parts of Ghizer. Burushaski stories, riddles, folk songs and the old poetry of the Mirs of Hunza and Nagar are all part of this tradition. Writers and cultural groups are creating textbooks and recordings, so that young people continue to speak it.',
      'Burushaski'),
  },
  wakhi: {
    summary: 'An Eastern Iranian language of the Pamir mountains, spoken in Gojal (upper Hunza) and Ishkoman.',
    facts: [['Family', 'Indo-European, Iranian (Eastern Iranian, Pamir group)'], ['Main dialects', 'Gojali (Hunza), Ishkoman and Chitral varieties; Wakhan and Tajik varieties abroad'], ['Spoken in', 'Gojal, Ishkoman and Yasin; Wakhan (Afghanistan), Tajikistan, Xinjiang (China)'], ['Script', 'Perso-Arabic in Pakistan; Latin and Cyrillic abroad; mainly oral'], ['Speakers', 'Tens of thousands in Pakistan; about one hundred thousand worldwide']],
    regions: ['hunza', 'ghizer'],
    body: page(
      'Wakhi is an Eastern Iranian language of the Pamir group, related to the languages of the high Pamir valleys of Tajikistan and Afghanistan. It is the language of the Wakhi people, who for centuries lived as herders and farmers in the Wakhan corridor at the meeting point of Central and South Asia. Over time many Wakhi families crossed the passes of the Karakoram and settled in the upper valleys of today\'s Gilgit-Baltistan. Wakhi was passed on orally by songs, proverbs and poems, and the old Iranian words of the language preserve the history of this movement along the Silk Road.',
      'Wakhi is spoken in several countries: in the Wakhan district of Afghanistan, in the Gorno-Badakhshan region of Tajikistan, in Tashkurgan in Xinjiang (China) and in northern Pakistan. It is therefore a language that crosses four national borders. Different areas write it in different scripts, which is one of the challenges for its standardisation.',
      'In Gilgit-Baltistan, Wakhi is the language of Gojal in upper Hunza (Sost, Passu, Gulmit, Shishkat and Khyber), and also of the Ishkoman and Yasin valleys in Ghizer and the Chitral side. The Wakhi community is mostly Ismaili, and its music, with the rubab and the daf, and its songs of the high pastures are an important part of the identity of Gojal. Many Wakhi people also speak Burushaski, Urdu and English, and local organisations run projects to record the language and teach it in schools.',
      'Wakhi'),
  },
  khowar: {
    summary: 'The main language of Chitral, also spoken in Ghizer, Gupis, Yasin and Ishkoman.',
    facts: [['Family', 'Indo-European, Indo-Aryan (Dardic, Chitral group)'], ['Main dialects', 'Chitrali (central), Gupis and Yasin varieties, Mastuji'], ['Spoken in', 'Chitral; Ghizer (Gupis, Yasin, Ishkoman, Punial) in Gilgit-Baltistan'], ['Script', 'Perso-Arabic (Urdu-based) script with extra letters'], ['Speakers', 'Roughly three hundred to four hundred thousand people']],
    regions: ['ghizer', 'gupis-yasin'],
    body: page(
      'Khowar is an Indo-Aryan language of the Dardic branch and is the main language of the Chitral valley. It developed in the high valleys of the Hindu Kush, where it was influenced by Persian, which was the language of the court and of poetry for centuries, and by the Iranian languages of its neighbours. Khowar has a rich oral heritage of folk songs, epic tales, riddles and proverbs, and it was written down in poetry and prose from the nineteenth and twentieth centuries.',
      'Khowar is spoken in the Chitral district of Khyber Pakhtunkhwa, which is its home, and in the western valleys of Gilgit-Baltistan. Smaller groups of speakers also live in Swat, Peshawar and Islamabad, and some in Afghanistan and in the Gulf states. Khowar is the lingua franca of many mountain communities of the area, and speakers of other mountain languages often use it as a second language.',
      'In Gilgit-Baltistan Khowar is the main language of the Ghizer district, in Gupis, Yasin, Ishkoman and Punial, where it is used with Shina, Burushaski and Wakhi. The culture of Khowar speakers includes poetry gatherings, music with the sitar and the dohol, and polo, a sport loved in Ghizer and Chitral. The Khowar Academy and local writers continue to publish poetry and stories to keep the language strong among the young.',
      'Khowar'),
  },
};

(async () => {
  await connectDB();
  const regions = Object.fromEntries((await Region.find().select('slug').lean()).map((r) => [r.slug, r._id]));
  for (const [slug, d] of Object.entries(LANGS)) {
    const a = await Art.findOne({ slug });
    if (!a) { console.log('missing', slug); continue; }
    a.summary = d.summary; a.body = d.body; a.sources = SRC;
    a.facts = d.facts.map(([label, value]) => ({ label, value }));
    if (d.regions) a.regions = d.regions.map((s) => regions[s]).filter(Boolean);
    await a.save();
    console.log('updated', slug, a.regions.length, 'regions');
  }
  await mongoose.disconnect();
})();
