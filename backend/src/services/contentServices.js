const repos = require('../repositories/contentRepositories');
const { createContentService, resolveRef } = require('./contentService');
const ApiError = require('../utils/ApiError');

const withRef = async (filter, key, repo, value) => {
  if (value) filter[key] = await resolveRef(repo, value);
  return filter;
};

const regions = createContentService({
  repo: repos.regions, label: 'Region', defaultSort: 'order name',
  listSelect: '-description',
  async beforeDelete(id) {
    if (await repos.destinations.exists({ region: id })) throw ApiError.conflict('Region has destinations. Move or delete them first.');
    if (await repos.places.exists({ region: id })) throw ApiError.conflict('Region has map places. Move or delete them first.');
  },
});

const destinations = createContentService({
  repo: repos.destinations, label: 'Destination', defaultSort: 'name',
  listSelect: '-description -culturalSignificance -accessibility',
  listPopulate: { path: 'region', select: 'name slug' },
  detailPopulate: [{ path: 'region', select: 'name slug' }, { path: 'nearby', match: { status: 'published' }, select: 'name slug images category location summary' }],
  async buildFilter(q) {
    const f = {};
    await withRef(f, 'region', repos.regions, q.region);
    if (q.category) f.category = q.category;
    if (q.season) f.bestSeason = q.season;
    return f;
  },
});

const categories = createContentService({
  repo: repos.categories, label: 'Category', defaultSort: 'order name',
  async beforeDelete(id) {
    if (await repos.articles.exists({ category: id })) throw ApiError.conflict('Category has articles. Move or delete them first.');
  },
});

const articles = createContentService({
  repo: repos.articles, label: 'Article', nameField: 'title', defaultSort: '-featured -publishedAt',
  listSelect: '-body',
  listPopulate: [{ path: 'category', select: 'name slug' }, { path: 'regions', select: 'name slug' }],
  detailPopulate: [{ path: 'category', select: 'name slug' }, { path: 'regions', select: 'name slug' }],
  async buildFilter(q) {
    const f = {};
    await withRef(f, 'category', repos.categories, q.category);
    if (q.region) f.regions = await resolveRef(repos.regions, q.region);
    if (q.community) f.communities = String(q.community).toLowerCase();
    return f;
  },
});

const blog = createContentService({
  repo: repos.blog, label: 'Post', nameField: 'title', defaultSort: '-featured -publishedAt', listSelect: '-body',
  async buildFilter(q) { return q.tag ? { tags: String(q.tag).toLowerCase() } : {}; },
});
const faqs = createContentService({
  repo: repos.faqs, label: 'FAQ', nameField: 'question', defaultSort: 'group order',
  async buildFilter(q) { return q.group ? { group: q.group } : {}; },
});
const testimonials = createContentService({ repo: repos.testimonials, label: 'Testimonial', defaultSort: 'order -publishedAt' });
const emergency = createContentService({ repo: repos.emergency, label: 'Emergency contact', defaultSort: 'order name' });

const places = createContentService({
  repo: repos.places, label: 'Map place', defaultSort: 'name',
  listPopulate: { path: 'region', select: 'name slug' }, detailPopulate: { path: 'region', select: 'name slug' },
  async buildFilter(q) {
    const f = {};
    await withRef(f, 'region', repos.regions, q.region);
    if (q.category) f.kind = q.category; // the admin "type" filter reuses the generic category query
    return f;
  },
});

// Ready-made itineraries priced by the budget planner.
const ROUTE_POP = { path: 'days.destinations', select: 'name slug images region location category' };
const tripRoutes = createContentService({
  repo: repos.tripRoutes, label: 'Trip route', defaultSort: 'order name', listPopulate: ROUTE_POP, detailPopulate: ROUTE_POP,
  async buildFilter(q) { return q.tag ? { interests: q.tag } : {}; },
});

module.exports = { regions, destinations, categories, articles, blog, faqs, testimonials, emergency, places, tripRoutes };
