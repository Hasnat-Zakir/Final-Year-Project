const crypto = require('crypto');
const sharp = require('sharp');
const { media: repo } = require('../repositories/cmsRepositories');
const HomepageSection = require('../models/HomepageSection');
const WebsiteSettings = require('../models/WebsiteSettings');
const Page = require('../models/Page');
const ApiError = require('../utils/ApiError');
const { getStorage } = require('../storage');
const { parsePagination, buildMeta } = require('../utils/pagination');
const settingsService = require('./settingsService');
const homepageService = require('./homepageService');

const MAX_WIDTH = 1920;
const ALLOWED = new Set(['jpeg', 'png', 'webp', 'gif']);

// Validates by decoding (not by trusting extension/MIME), strips metadata, resizes and converts to WebP.
async function optimise(buffer) {
  let meta;
  try { meta = await sharp(buffer).metadata(); } catch { throw ApiError.badRequest('File is not a valid image'); }
  if (!ALLOWED.has(meta.format)) throw ApiError.badRequest('Only JPEG, PNG, WebP or GIF images are allowed');
  const { data, info } = await sharp(buffer).rotate().resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

const slugify = require('../utils/slugify');
const { replaceUrlEverywhere } = require('../utils/replaceUrlEverywhere');

// Readable, unique file names: <what-it-shows>-<time><random>.webp (e.g. attabad-lake-lx3k2a9f.webp).
const newName = (base) => `${(slugify(String(base || '').replace(/\.[^.]+$/, '')) || 'image').slice(0, 50)}-${Date.now().toString(36)}${crypto.randomBytes(2).toString('hex')}.webp`;
const cleanFolder = (f) => (f || 'general').split('/').map((x) => slugify(x).slice(0, 60)).filter(Boolean).slice(0, 5).join('/') || 'general';

async function upload(file, { alt, category, folder }, userId) {
  if (!file) throw ApiError.badRequest('No file uploaded');
  const { data, width, height } = await optimise(file.buffer);
  const storage = getStorage();
  const dir = cleanFolder(folder);
  const { url, key } = await storage.save(data, newName(dir.split('/').pop() === 'general' ? file.originalname : dir.split('/').pop()), dir);
  return repo.create({ url, key, storage: storage.name, filename: file.originalname.slice(0, 120), mimeType: 'image/webp',
    size: data.length, width, height, alt, folder: dir, category: category || dir.split('/')[0], uploadedBy: userId });
}

async function list(query) {
  const p = parsePagination(query, { maxLimit: 60 });
  const filter = {};
  if (query.category) filter.category = query.category;
  if (query.folder) filter.folder = new RegExp(`^${esc(query.folder)}(/|$)`); // a folder and everything inside it
  if (query.q) filter.$text = { $search: query.q };
  const { items, total } = await repo.list({ filter, ...p });
  return { items, meta: buildMeta(total, p) };
}

// Alt text / category, and optionally move the file to another folder (every page using it is updated).
async function update(id, { folder, ...patch }) {
  if (folder !== undefined) {
    const cur = await repo.findById(id);
    if (!cur) throw ApiError.notFound('Media not found');
    const dir = cleanFolder(folder);
    if (dir !== cur.folder) await moveToFolder(cur, dir);
  }
  const m = Object.keys(patch).length ? await repo.update(id, patch) : await repo.findById(id);
  if (!m) throw ApiError.notFound('Media not found');
  return m;
}

async function moveToFolder(m, dir) {
  const storage = getStorage();
  if (m.storage !== 'local' || typeof storage.move !== 'function') { m.folder = dir; await m.save(); return m; } // cloud files keep their URL
  const oldUrl = m.url;
  const { url, key } = await storage.move(m.key, dir);
  Object.assign(m, { url, key, folder: dir, category: dir.split('/')[0] });
  await m.save();
  await repointReferences(oldUrl, url);
  await replaceUrlEverywhere(oldUrl, url);
  return m;
}

function esc(s) { return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'); }

async function isInUse(url) {
  const re = new RegExp(esc(url));
  const [sections, settings, pageHits] = await Promise.all([
    HomepageSection.find().lean(), WebsiteSettings.findOne().lean(), Page.countDocuments({ body: re }),
  ]);
  return sections.some((s) => re.test(JSON.stringify(s.config))) || (settings && re.test(JSON.stringify(settings))) || pageHits > 0;
}

async function repointReferences(oldUrl, newUrl) {
  const swap = (o) => JSON.parse(JSON.stringify(o).split(oldUrl).join(newUrl));
  for (const s of await HomepageSection.find()) {
    if (JSON.stringify(s.config).includes(oldUrl)) { s.config = swap(s.config); s.markModified('config'); await s.save(); }
  }
  const st = await WebsiteSettings.findOne().lean();
  if (st && JSON.stringify(st).includes(oldUrl)) {
    const { _id, __v, createdAt, updatedAt, ...rest } = swap(st);
    await WebsiteSettings.updateOne({ key: 'main' }, { $set: rest });
  }
  const pages = await Page.find({ body: new RegExp(esc(oldUrl)) });
  for (const p of pages) { p.body = p.body.split(oldUrl).join(newUrl); await p.save(); }
  settingsService.invalidate();
  homepageService.invalidate();
}

// Replace the image file; the new file gets a new URL (cache-safe) and every reference is repointed.
async function replaceFile(id, file) {
  const m = await repo.findById(id);
  if (!m) throw ApiError.notFound('Media not found');
  if (!file) throw ApiError.badRequest('No file uploaded');
  const { data, width, height } = await optimise(file.buffer);
  const storage = getStorage();
  const { url, key } = await storage.save(data, newName(m.folder && m.folder !== 'general' ? m.folder.split('/').pop() : file.originalname), m.storage === 'local' ? (m.folder || 'general') : m.folder);
  const oldUrl = m.url;
  const oldKey = m.key;
  Object.assign(m, { url, key, size: data.length, width, height });
  await m.save();
  await repointReferences(oldUrl, url);
  await replaceUrlEverywhere(oldUrl, url); // content, listings and packages too
  await storage.remove(oldKey).catch(() => {});
  return m;
}

async function remove(id, { force = false } = {}) {
  const m = await repo.findById(id);
  if (!m) throw ApiError.notFound('Media not found');
  if (!force && (await isInUse(m.url))) throw ApiError.conflict('Image is used on the website. Replace it, or delete with force=true.');
  await getStorage().remove(m.key).catch(() => {});
  await repo.remove(id);
}

// Every folder in use, with how many images it holds (for the folder filter).
async function folders() {
  const rows = await require('../models/Media').aggregate([{ $group: { _id: '$folder', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]);
  return rows.map((r) => ({ folder: r._id || 'general', count: r.count }));
}

module.exports = { upload, list, update, replaceFile, remove, folders, moveToFolder, cleanFolder, categories: () => repo.categories() };
