// Declarative CMS definitions: one config per content type drives list, filters and form.
// Field types: text | number | textarea | html | select | refselect | refmulti | multiselect | image | images | coords | tags | facts | checkbox

const SEASONS = ['spring', 'summer', 'autumn', 'winter'].map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }))
const DEST_CATEGORIES = ['valley', 'lake', 'fort', 'pass', 'national_park', 'waterfall', 'peak', 'meadow', 'village', 'museum', 'viewpoint', 'resort', 'other']
  .map((v) => ({ value: v, label: v.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) }))

const flags = [
  { name: 'featured', type: 'checkbox', label: 'Featured (can appear on the homepage)' },
  { name: 'needsReview', type: 'checkbox', label: 'Needs editor review (content not yet verified)' },
]

export const CONTENT = {
  regions: {
    title: 'Regions', singular: 'region', endpoint: '/regions', nameKey: 'name',
    fields: [
      { name: 'name', type: 'text', label: 'Name', required: true },
      { name: 'summary', type: 'text', label: 'Short summary' },
      { name: 'description', type: 'html', label: 'Description (HTML)' },
      { name: 'image', type: 'image', label: 'Cover image' },
      { name: 'images', type: 'images', label: 'Gallery' },
      { name: 'languages', type: 'tags', label: 'Languages (comma separated)' },
      { name: 'coords', type: 'coords', label: 'Centre point', optional: true },
      { name: 'order', type: 'number', label: 'Display order' },
      ...flags,
    ],
  },
  destinations: {
    title: 'Destinations', singular: 'destination', endpoint: '/destinations', nameKey: 'name',
    filters: [
      { key: 'category', label: 'All types', options: DEST_CATEGORIES },
      { key: 'region', label: 'All regions', optionsFrom: '/regions/manage', valueKey: 'slug', labelKey: 'name' },
    ],
    columns: [{ key: 'category' }, { key: 'region', render: (r) => r.region?.name }],
    fields: [
      { name: 'name', type: 'text', label: 'Name', required: true },
      { name: 'region', type: 'refselect', label: 'Region', from: '/regions/manage', required: true },
      { name: 'category', type: 'select', label: 'Type', options: DEST_CATEGORIES, required: true },
      { name: 'summary', type: 'text', label: 'Short summary' },
      { name: 'description', type: 'html', label: 'Description (HTML)' },
      { name: 'images', type: 'images', label: 'Images (first is the cover)' },
      { name: 'coords', type: 'coords', label: 'Coordinates (latitude / longitude)', required: true },
      { name: 'bestSeason', type: 'multiselect', label: 'Best season', options: SEASONS },
      { name: 'visitDuration', type: 'text', label: 'Estimated visiting time' },
      { name: 'accessibility', type: 'textarea', label: 'Accessibility / how to get there' },
      { name: 'nearby', type: 'refmulti', label: 'Nearby attractions', from: '/destinations/manage' },
      { name: 'culturalSignificance', type: 'html', label: 'Cultural significance (HTML)' },
      ...flags,
    ],
  },
  categories: {
    title: 'Culture categories', singular: 'category', endpoint: '/culture/categories', nameKey: 'name',
    fields: [
      { name: 'name', type: 'text', label: 'Name', required: true },
      { name: 'description', type: 'textarea', label: 'Description' },
      { name: 'image', type: 'image', label: 'Image' },
      { name: 'order', type: 'number', label: 'Display order' },
    ],
  },
  articles: {
    title: 'Cultural content', singular: 'article', endpoint: '/culture/articles', nameKey: 'title',
    filters: [{ key: 'category', label: 'All categories', optionsFrom: '/culture/categories/manage', valueKey: 'slug', labelKey: 'name' }],
    columns: [{ key: 'category', render: (r) => r.category?.name }],
    fields: [
      { name: 'category', type: 'refselect', label: 'Category (food, clothing, festivals...)', from: '/culture/categories/manage', required: true },
      { name: 'title', type: 'text', label: 'Title', required: true },
      { name: 'summary', type: 'text', label: 'Short summary' },
      { name: 'body', type: 'html', label: 'Content (HTML)' },
      { name: 'images', type: 'images', label: 'Images' },
      { name: 'regions', type: 'refmulti', label: 'Regions', from: '/regions/manage' },
      { name: 'communities', type: 'tags', label: 'Communities (e.g. shina, balti, burusho, wakhi)' },
      { name: 'facts', type: 'facts', label: 'Key facts (e.g. Origin, Ingredients)' },
      { name: 'coords', type: 'coords', label: 'Location (for historical places)', optional: true },
      { name: 'sources', type: 'textarea', label: 'Sources / how this was verified' },
      ...flags,
    ],
  },
  blog: {
    title: 'Blog posts', singular: 'post', endpoint: '/blog', nameKey: 'title',
    fields: [
      { name: 'title', type: 'text', label: 'Title', required: true },
      { name: 'summary', type: 'text', label: 'Short summary' },
      { name: 'body', type: 'html', label: 'Content (HTML)' },
      { name: 'image', type: 'image', label: 'Cover image' },
      { name: 'tags', type: 'tags', label: 'Tags (comma separated)' },
      { name: 'authorName', type: 'text', label: 'Author name' },
      ...flags,
    ],
  },
  faqs: {
    title: 'FAQs', singular: 'FAQ', endpoint: '/faqs', nameKey: 'question',
    columns: [{ key: 'group' }],
    fields: [
      { name: 'question', type: 'text', label: 'Question', required: true },
      { name: 'answer', type: 'html', label: 'Answer (HTML)', required: true },
      { name: 'group', type: 'text', label: 'Group (e.g. Booking, Payments, Travel)' },
      { name: 'order', type: 'number', label: 'Display order' },
    ],
  },
  testimonials: {
    title: 'Testimonials', singular: 'testimonial', endpoint: '/testimonials', nameKey: 'name',
    fields: [
      { name: 'name', type: 'text', label: 'Traveller name', required: true },
      { name: 'location', type: 'text', label: 'From (city / country)' },
      { name: 'quote', type: 'textarea', label: 'Quote (use real feedback only)', required: true },
      { name: 'rating', type: 'number', label: 'Rating (1-5, optional)', optional: true },
      { name: 'image', type: 'image', label: 'Photo (with permission)' },
      { name: 'order', type: 'number', label: 'Display order' },
    ],
  },
  emergency: {
    title: 'Emergency contacts', singular: 'contact', endpoint: '/emergency-contacts', nameKey: 'name',
    columns: [{ key: 'phone' }, { key: 'area' }],
    fields: [
      { name: 'name', type: 'text', label: 'Service name', required: true },
      { name: 'phone', type: 'text', label: 'Phone number (verify before publishing)', required: true },
      { name: 'area', type: 'text', label: 'Area covered' },
      { name: 'description', type: 'text', label: 'Notes' },
      { name: 'order', type: 'number', label: 'Display order' },
    ],
  },
}
