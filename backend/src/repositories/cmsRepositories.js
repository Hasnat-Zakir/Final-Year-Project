const WebsiteSettings = require('../models/WebsiteSettings');
const HomepageSection = require('../models/HomepageSection');
const Page = require('../models/Page');
const Media = require('../models/Media');
const baseRepo = require('../utils/baseRepository');

const settings = {
  get: () => WebsiteSettings.findOne({ key: 'main' }).lean(),
  upsert: (patch) => WebsiteSettings.findOneAndUpdate({ key: 'main' }, { $set: patch, $setOnInsert: { key: 'main' } },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }).lean(),
};

const homepage = {
  ...baseRepo(HomepageSection),
  list: (filter = {}) => HomepageSection.find(filter).sort('order createdAt').lean(),
  async nextOrder() {
    const last = await HomepageSection.findOne().sort('-order').select('order').lean();
    return last ? last.order + 1 : 0;
  },
  reorder: (ids) => HomepageSection.bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { $set: { order: i } } } }))),
  countByIds: (ids) => HomepageSection.countDocuments({ _id: { $in: ids } }),
  total: () => HomepageSection.countDocuments(),
};

const pages = baseRepo(Page);
const media = { ...baseRepo(Media), categories: () => Media.distinct('category') };

module.exports = { settings, homepage, pages, media };
