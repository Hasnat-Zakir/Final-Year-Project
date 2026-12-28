const NodeCache = require('node-cache');
const env = require('../config/env');
const settingsService = require('./settingsService');
const Region = require('../models/Region');
const Destination = require('../models/Destination');
const MapPlace = require('../models/MapPlace');
const CulturalCategory = require('../models/CulturalCategory');
const CulturalArticle = require('../models/CulturalArticle');
const BlogPost = require('../models/BlogPost');
const Page = require('../models/Page');
const Agency = require('../models/Agency');
const TourPackage = require('../models/TourPackage');
const Property = require('../models/Property');

const cache = new NodeCache({ stdTTL: 600, useClones: false });

// Public pages that need no database record.
const STATIC = {
  '/': { h1: null, desc: null },
  '/explore': { title: 'Explore Gilgit-Baltistan', desc: 'Browse the regions, valleys, lakes, passes and attractions of Gilgit-Baltistan and plan where to go.' },
  '/map': { title: 'Interactive Map of Gilgit-Baltistan', desc: 'Interactive map of destinations, hotels, hospitals, fuel stations and other places across Gilgit-Baltistan.' },
  '/plan-trip': { title: 'Trip Budget Planner', desc: 'Plan a trip to Gilgit-Baltistan: choose a route, group size and style, and get an estimated budget.' },
  '/blog': { title: 'Travel Blog', desc: 'Travel stories, guides and tips for visiting Gilgit-Baltistan.' },
  '/faq': { title: 'Frequently Asked Questions', desc: 'Answers to common questions about travelling in Gilgit-Baltistan: permits, seasons, roads, safety and more.' },
  '/testimonials': { title: 'Traveller Testimonials', desc: 'What travellers say about their trips to Gilgit-Baltistan.' },
  '/emergency': { title: 'Emergency Contacts', desc: 'Emergency, rescue, hospital and police contacts for travellers in Gilgit-Baltistan.' },
  '/budget-calculator': { title: 'Travel Budget Calculator', desc: 'Calculate the cost of your trip to Gilgit-Baltistan: transport, stay, food and activities.' },
  '/culture': { title: 'Culture & Heritage', desc: 'Languages, festivals, food, crafts, history and traditions of the people of Gilgit-Baltistan.' },
  '/agencies': { title: 'Verified Tour Agencies', desc: 'Verified tour and trekking agencies operating in Gilgit-Baltistan.' },
  '/packages': { title: 'Tour Packages', desc: 'Upcoming tour packages in Gilgit-Baltistan from verified agencies.' },
  '/stay': { title: 'Hotels & Guest Houses', desc: 'Verified hotels, guest houses and lodges in Gilgit-Baltistan.' },
};
// Real pages that exist but must not be indexed (forms and private dashboards).
const NOINDEX_EXACT = ['/login', '/register', '/forgot-password', '/reset-password', '/plan-trip/book'];
const NOINDEX_PREFIX = ['/admin', '/dashboard', '/agency', '/hotel'];

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = (html) => String(html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const clip = (s, n) => { const t = plain(s); return t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…'; };
const abs = (p) => (!p ? '' : /^https?:\/\//i.test(p) ? p : env.siteUrl + (p.startsWith('/') ? p : '/' + p));
const unslug = (s) => s.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const get = (Model, filter, select) => Model.findOne(filter).select(select).lean();
const PUB = { status: 'published' };

async function approvedAgencyIds() {
  return (await Agency.find({ verification: 'approved' }).select('_id').lean()).map((a) => a._id);
}

// Looks up the record behind a path. Returns { record, kind } or null when it does not exist (or is unpublished).
async function lookup(parts) {
  const [a, b, c] = parts;
  if (a === 'regions' && b && !c) { const r = await get(Region, { slug: b, ...PUB }, 'name slug summary description image images location updatedAt'); return r && { kind: 'region', r }; }
  if (a === 'destinations' && b && !c) { const r = await get(Destination, { slug: b, ...PUB }, 'name slug summary description images location category region updatedAt'); return r && { kind: 'destination', r }; }
  if (a === 'places' && b && !c) { const r = await get(MapPlace, { slug: b, ...PUB }, 'name slug kind summary description images location phone website updatedAt'); return r && { kind: 'place', r }; }
  if (a === 'blog' && b && !c) { const r = await get(BlogPost, { slug: b, ...PUB }, 'title slug summary body image authorName publishedAt updatedAt'); return r && { kind: 'blog', r }; }
  if (a === 'p' && b && !c) { const r = await get(Page, { slug: b, ...PUB }, 'title slug body updatedAt'); return r && { kind: 'page', r }; }
  if (a === 'culture' && b && !c) { const r = await get(CulturalCategory, { slug: b, ...PUB }, 'name slug description image images updatedAt'); return r && { kind: 'category', r }; }
  if (a === 'culture' && b && c) {
    const cat = await get(CulturalCategory, { slug: b, ...PUB }, '_id name slug');
    if (!cat) return null;
    const r = await get(CulturalArticle, { slug: c, category: cat._id, ...PUB }, 'title slug summary body images facts publishedAt updatedAt');
    return r && { kind: 'article', r, cat };
  }
  if (a === 'agencies' && b && !c) { const r = await get(Agency, { slug: b, verification: 'approved' }, 'name slug summary description logo address updatedAt'); return r && { kind: 'agency', r }; }
  if (a === 'packages' && b && !c) { const r = await get(TourPackage, { slug: b, ...PUB, agency: { $in: await approvedAgencyIds() } }, 'title slug summary description images price durationDays updatedAt'); return r && { kind: 'package', r }; }
  if (a === 'stay' && b && !c) { const r = await get(Property, { slug: b, ...PUB, verification: 'approved' }, 'name slug type summary description images address location updatedAt'); return r && { kind: 'property', r }; }
  return null;
}

// Links shown on list pages so crawlers (and users without JavaScript) can reach every child page.
async function listLinks(path) {
  const map = {
    '/explore': async () => (await Region.find(PUB).sort('order name').select('name slug').lean()).map((x) => [`/regions/${x.slug}`, x.name]),
    '/culture': async () => (await CulturalCategory.find(PUB).sort('order name').select('name slug').lean()).map((x) => [`/culture/${x.slug}`, x.name]),
    '/blog': async () => (await BlogPost.find(PUB).sort('-publishedAt').limit(60).select('title slug').lean()).map((x) => [`/blog/${x.slug}`, x.title]),
    '/agencies': async () => (await Agency.find({ verification: 'approved' }).select('name slug').lean()).map((x) => [`/agencies/${x.slug}`, x.name]),
    '/stay': async () => (await Property.find({ ...PUB, verification: 'approved' }).select('name slug').lean()).map((x) => [`/stay/${x.slug}`, x.name]),
  };
  if (path.startsWith('/culture/') && path.split('/').length === 3) {
    const cat = await get(CulturalCategory, { slug: path.split('/')[2], ...PUB }, '_id slug');
    if (!cat) return [];
    return (await CulturalArticle.find({ category: cat._id, ...PUB }).sort('-featured -publishedAt').limit(100).select('title slug').lean()).map((x) => [`/culture/${cat.slug}/${x.slug}`, x.title]);
  }
  if (path === '/packages') {
    const list = await TourPackage.find({ ...PUB, agency: { $in: await approvedAgencyIds() }, departureDate: { $gte: new Date() } }).sort('departureDate').limit(60).select('title slug').lean();
    return list.map((x) => [`/packages/${x.slug}`, x.title]);
  }
  if (path === '/explore') {
    const d = await Destination.find(PUB).sort('name').limit(100).select('name slug').lean();
    return [...(await map['/explore']()), ...d.map((x) => [`/destinations/${x.slug}`, x.name])];
  }
  return map[path] ? map[path]() : [];
}

function jsonLdFor(kind, r, url, image, settings, cat) {
  const org = { '@type': 'Organization', name: settings.siteName, url: env.siteUrl, ...(settings.logo ? { logo: abs(settings.logo) } : {}) };
  const geo = r?.location?.coordinates?.length === 2 ? { '@type': 'GeoCoordinates', longitude: r.location.coordinates[0], latitude: r.location.coordinates[1] } : undefined;
  const base = { '@context': 'https://schema.org' };
  const imgs = image ? { image } : {};
  switch (kind) {
    case 'home': {
      const sameAs = Object.values(settings.social || {}).filter((v) => /^https?:\/\//.test(v || ''));
      return [
        { ...base, ...org, description: settings.description || undefined, ...(settings.contact?.email ? { email: settings.contact.email } : {}), ...(settings.contact?.phones?.[0] ? { telephone: settings.contact.phones[0] } : {}), ...(sameAs.length ? { sameAs } : {}) },
        { ...base, '@type': 'WebSite', name: settings.siteName, url: env.siteUrl },
        { ...base, '@type': 'TouristDestination', name: 'Gilgit-Baltistan', url: env.siteUrl, description: settings.description || undefined, ...imgs, geo: { '@type': 'GeoCoordinates', latitude: 35.9, longitude: 74.8 }, containedInPlace: { '@type': 'Country', name: 'Pakistan' } },
      ];
    }
    case 'region': case 'destination':
      return [{ ...base, '@type': 'TouristDestination', name: r.name, description: clip(r.summary || r.description, 300) || undefined, url, ...imgs, ...(geo ? { geo } : {}), containedInPlace: { '@type': 'AdministrativeArea', name: 'Gilgit-Baltistan, Pakistan' }, provider: org }];
    case 'place':
      return [{ ...base, '@type': 'Place', name: r.name, description: clip(r.summary || r.description, 300) || undefined, url, ...imgs, ...(geo ? { geo } : {}), ...(r.phone ? { telephone: r.phone } : {}) }];
    case 'article': case 'blog':
      return [{ ...base, '@type': 'Article', headline: r.title.slice(0, 110), description: clip(r.summary || r.body, 300) || undefined, ...imgs, mainEntityOfPage: url, datePublished: r.publishedAt || undefined, dateModified: r.updatedAt || undefined, author: { '@type': r.authorName ? 'Person' : 'Organization', name: r.authorName || settings.siteName }, publisher: org, ...(cat ? { articleSection: cat.name } : {}) }];
    case 'agency':
      return [{ ...base, '@type': 'TravelAgency', name: r.name, description: clip(r.summary || r.description, 300) || undefined, url, ...(r.logo ? { logo: abs(r.logo) } : {}), ...(r.address ? { address: r.address } : {}) }];
    case 'package':
      return [{ ...base, '@type': 'TouristTrip', name: r.title, description: clip(r.summary || r.description, 300) || undefined, url, ...imgs, offers: { '@type': 'Offer', price: r.price, priceCurrency: 'PKR', url } }];
    case 'property':
      return [{ ...base, '@type': 'LodgingBusiness', name: r.name, description: clip(r.summary || r.description, 300) || undefined, url, ...imgs, ...(r.address ? { address: r.address } : {}), ...(geo ? { geo } : {}) }];
    default: return [];
  }
}

// Everything the front end needs for one public path: SEO fields, a status code, and crawler-visible HTML.
async function resolve(rawPath) {
  const path = ('/' + String(rawPath || '/').split(/[?#]/)[0].replace(/^\/+/, '')).replace(/\/+$/, '') || '/';
  const settings = await settingsService.getPublic();
  const site = settings.siteName;
  const out = { status: 200, indexable: true, path, canonical: env.siteUrl + (path === '/' ? '' : path), siteName: site, jsonLd: [], links: [], bodyHtml: '' };
  const seo = settings.seo || {};
  const defaultImage = abs(seo.ogImage || settings.logo);
  const finish = (o) => {
    o.title = o.title.length > 70 ? o.title.slice(0, 67) + '…' : o.title;
    o.description = clip(o.description || settings.description || '', 160);
    o.image = o.image ?? defaultImage;
    return o;
  };
  const parts = path.split('/').filter(Boolean);

  // Private areas: real, login-protected, never indexed.
  if (NOINDEX_EXACT.includes(path) || NOINDEX_PREFIX.some((p) => path === p || path.startsWith(p + '/'))) {
    const admin = path.startsWith('/admin');
    return finish({ ...out, indexable: false, h1: admin ? 'Admin' : unslug(parts[0] || 'Account'), title: `${admin ? 'Admin' : unslug(parts[0])} | ${site}`, description: '', image: '', canonical: '' });
  }

  if (path === '/') {
    const o = { ...out, title: seo.title || site, description: seo.description || settings.description || settings.slogan, h1: settings.slogan || site };
    o.jsonLd = jsonLdFor('home', null, o.canonical, defaultImage, settings);
    o.links = (settings.nav || []).filter((n) => n.visible !== false && n.path && n.path.startsWith('/')).map((n) => [n.path, n.label]);
    return finish(o);
  }

  if (STATIC[path]) {
    const s = STATIC[path];
    const o = { ...out, title: `${s.title} | ${site}`, description: s.desc, h1: s.title };
    o.links = await listLinks(path);
    return finish(o);
  }

  const found = await lookup(parts);
  if (!found) {
    return finish({ ...out, status: 404, indexable: false, title: `Page not found | ${site}`, description: 'The page you are looking for does not exist.', h1: 'Page not found', image: '', canonical: '' });
  }

  const { kind, r, cat } = found;
  const name = r.name || r.title;
  const firstImg = (r.images && r.images[0]) || r.image || r.logo || '';
  const o = {
    ...out, h1: name,
    title: kind === 'category' ? `${name} — Culture of Gilgit-Baltistan | ${site}` : `${name} | ${site}`,
    description: r.summary || r.description || r.body,
    image: abs(firstImg) || undefined,
  };
  if (kind === 'article' || kind === 'blog' || kind === 'page') o.bodyHtml = r.body || '';
  else if (r.description) o.bodyHtml = `<p>${esc(plain(r.description)).slice(0, 4000)}</p>`;
  if (kind === 'article' && r.facts?.length) o.bodyHtml += '<ul>' + r.facts.map((f) => `<li><strong>${esc(f.label)}:</strong> ${esc(f.value)}</li>`).join('') + '</ul>';
  if (kind === 'category') o.links = await listLinks(path);
  o.jsonLd = jsonLdFor(kind, r, o.canonical, o.image || defaultImage, settings, cat);
  if (kind === 'article' || kind === 'category') {
    const crumbs = [['Home', env.siteUrl], ['Culture', env.siteUrl + '/culture'], ...(cat ? [[cat.name, `${env.siteUrl}/culture/${cat.slug}`]] : []), [name, o.canonical]];
    o.jsonLd.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) });
  }
  return finish(o);
}

// Complete XML sitemap of every public, indexable page.
async function sitemapXml() {
  const hit = cache.get('sitemap');
  if (hit) return hit;
  const urls = [];
  const add = (path, lastmod, changefreq = 'weekly', priority = '0.6') => urls.push({ loc: env.siteUrl + (path === '/' ? '' : path), lastmod, changefreq, priority });
  add('/', undefined, 'daily', '1.0');
  for (const p of Object.keys(STATIC)) if (p !== '/') add(p, undefined, 'weekly', '0.8');
  const q = async (Model, filter, sel, fn) => { for (const x of await Model.find(filter).select(sel + ' slug updatedAt').lean()) add(fn(x), x.updatedAt); };
  await q(Region, PUB, '', (x) => `/regions/${x.slug}`);
  await q(Destination, PUB, '', (x) => `/destinations/${x.slug}`);
  await q(MapPlace, PUB, '', (x) => `/places/${x.slug}`);
  await q(BlogPost, PUB, '', (x) => `/blog/${x.slug}`);
  await q(Page, PUB, '', (x) => `/p/${x.slug}`);
  await q(Agency, { verification: 'approved' }, '', (x) => `/agencies/${x.slug}`);
  await q(Property, { ...PUB, verification: 'approved' }, '', (x) => `/stay/${x.slug}`);
  await q(TourPackage, { ...PUB, agency: { $in: await approvedAgencyIds() }, departureDate: { $gte: new Date() } }, '', (x) => `/packages/${x.slug}`);
  const cats = await CulturalCategory.find(PUB).select('slug updatedAt').lean();
  for (const c of cats) add(`/culture/${c.slug}`, c.updatedAt);
  const catSlug = Object.fromEntries((await CulturalCategory.find(PUB).select('_id slug').lean()).map((c) => [String(c._id), c.slug]));
  for (const a of await CulturalArticle.find(PUB).select('slug category updatedAt').lean()) if (catSlug[String(a.category)]) add(`/culture/${catSlug[String(a.category)]}/${a.slug}`, a.updatedAt);
  const seen = new Set();
  const body = urls.filter((u) => !seen.has(u.loc) && seen.add(u.loc)).map((u) =>
    `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${new Date(u.lastmod).toISOString().slice(0, 10)}</lastmod>` : ''}<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
  cache.set('sitemap', xml);
  return xml;
}

const robotsTxt = () => `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /dashboard\nDisallow: /agency\nDisallow: /hotel\nDisallow: /login\nDisallow: /register\n\nSitemap: ${env.siteUrl}/sitemap.xml\n`;

module.exports = { resolve, sitemapXml, robotsTxt, clearCache: () => cache.flushAll() };
