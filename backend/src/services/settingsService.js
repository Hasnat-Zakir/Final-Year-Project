const NodeCache = require('node-cache');
const { settings: repo } = require('../repositories/cmsRepositories');

const cache = new NodeCache({ stdTTL: 300 });

// Shown as the website's contact email until an admin enters a different one in Admin -> Website settings.
const DEFAULT_CONTACT_EMAIL = 'gbtourism005@gmail.com';

// Editable starting point stored in the DB on first run; admins change everything afterwards.
const DEFAULTS = {
  siteName: 'Gilgit-Baltistan Tourism & Culture',
  slogan: 'Discover the mountains, culture and heritage of Gilgit-Baltistan',
  description: 'Tourism, culture and travel management platform for Gilgit-Baltistan.',
  nav: [
    { label: 'Home', path: '/', order: 0, visible: true },
    { label: 'Explore', path: '/explore', order: 1, visible: true },
    { label: 'Culture', path: '/culture', order: 2, visible: true },
    { label: 'Map', path: '/map', order: 2.5, visible: true },
    { label: 'Stay', path: '/stay', order: 3, visible: true },
    { label: 'Tours', path: '/packages', order: 4, visible: true },
    { label: 'Agencies', path: '/agencies', order: 5, visible: true },
    { label: 'Blog', path: '/blog', order: 5.5, visible: true },
    { label: 'FAQ', path: '/faq', order: 5.6, visible: true },
    { label: 'About', path: '/p/about-us', order: 6, visible: true },
    { label: 'Contact', path: '/p/contact-us', order: 7, visible: true },
  ],
  contact: { email: DEFAULT_CONTACT_EMAIL },
  footer: { text: '', links: [{ label: 'Privacy Policy', path: '/p/privacy-policy' }, { label: 'Terms & Conditions', path: '/p/terms-and-conditions' }] },
};

async function ensureDefaults() {
  if (!(await repo.get())) await repo.upsert(DEFAULTS);
}

async function getPublic() {
  let s = cache.get('public');
  if (!s) {
    await ensureDefaults();
    const { _id, __v, key, createdAt, updatedAt, ...rest } = await repo.get();
    s = { ...rest, contact: { ...rest.contact, email: rest.contact?.email || DEFAULT_CONTACT_EMAIL } };
    cache.set('public', s);
  }
  return s;
}

// Dot-path $set per top-level group so partial updates don't wipe sibling fields.
async function update(patch) {
  await ensureDefaults();
  const flat = {};
  for (const [k, v] of Object.entries(patch)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k2, v2] of Object.entries(v)) flat[`${k}.${k2}`] = v2;
    else flat[k] = v;
  }
  await repo.upsert(flat);
  cache.flushAll();
  return getPublic();
}

module.exports = { ensureDefaults, getPublic, update, invalidate: () => cache.flushAll() };
