const baseRepository = require('../utils/baseRepository');
const Region = require('../models/Region');
const Destination = require('../models/Destination');
const CulturalCategory = require('../models/CulturalCategory');
const CulturalArticle = require('../models/CulturalArticle');
const BlogPost = require('../models/BlogPost');
const Faq = require('../models/Faq');
const Testimonial = require('../models/Testimonial');
const EmergencyContact = require('../models/EmergencyContact');
const MapPlace = require('../models/MapPlace');
const TripRoute = require('../models/TripRoute');

// Repository with slug lookup and populate/select-aware listing.
const contentRepository = (Model) => ({
  ...baseRepository(Model),
  findBySlug: (slug, filter = {}) => Model.findOne({ slug, ...filter }),
  slugExists: (slug, exceptId) => Model.exists({ slug, ...(exceptId && { _id: { $ne: exceptId } }) }),
  exists: (filter) => Model.exists(filter),
  count: (filter) => Model.countDocuments(filter),
  async list({ filter = {}, skip = 0, limit = 12, sort = '-createdAt', select, populate }) {
    let q = Model.find(filter);
    if (select) q = q.select(select);
    if (populate) q = q.populate(populate);
    const [items, total] = await Promise.all([q.sort(sort).skip(skip).limit(limit).lean(), Model.countDocuments(filter)]);
    return { items, total };
  },
  get: (filter, { select, populate } = {}) => {
    let q = Model.findOne(filter);
    if (select) q = q.select(select);
    if (populate) q = q.populate(populate);
    return q.lean();
  },
  getById(id, populate) {
    let q = Model.findById(id);
    if (populate) q = q.populate(populate);
    return q.lean();
  },
});

module.exports = {
  regions: contentRepository(Region),
  destinations: contentRepository(Destination),
  categories: contentRepository(CulturalCategory),
  articles: contentRepository(CulturalArticle),
  blog: contentRepository(BlogPost),
  faqs: contentRepository(Faq),
  testimonials: contentRepository(Testimonial),
  emergency: contentRepository(EmergencyContact),
  places: contentRepository(MapPlace),
  tripRoutes: contentRepository(TripRoute),
};
