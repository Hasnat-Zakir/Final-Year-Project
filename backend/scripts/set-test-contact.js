// Puts made-up TEST contact details on the website (footer, WhatsApp button). Replace them in Admin -> Website settings.
require('dotenv').config();
require('./_guard')('set-test-contact.js');
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const S = require('../src/models/WebsiteSettings');
(async () => {
  await connectDB();
  await S.updateOne({ key: 'main' }, { $set: {
    'contact.email': 'hasnat.test@example.com',
    'contact.phones': ['+92 300 1234567', '+92 355 7654321'],
    'contact.address': 'Department of Computer Science (test address), Gilgit, Gilgit-Baltistan, Pakistan',
    'contact.hours': 'Mon-Sat, 9:00 AM - 6:00 PM',
    'social.whatsapp': '+923001234567',
    'social.facebook': 'https://facebook.com/gbtourism.test',
    'social.instagram': 'https://instagram.com/gbtourism.test',
    'footer.text': 'Developed by Hasnat Zakir (S23BDOCS1E02041), Department of Computer Science - Final Year Project.',
  } });
  console.log('done');
  await mongoose.disconnect();
})();
