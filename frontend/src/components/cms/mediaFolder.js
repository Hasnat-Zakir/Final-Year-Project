// Which uploads/ folder a picture belongs in, from what is being edited. Mirrors backend/scripts/organize-uploads.js
// so new and old pictures end up in the same place, e.g. regions/hunza/attabad-lake or culture/languages/burushaski.
export const slug = (x) => String(x || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
const join = (...parts) => parts.map(slug).filter(Boolean).join('/')

export function folderFor(resource, v = {}, names = {}) {
  const n = v.name || v.title
  const region = names.region || 'other-regions'
  switch (resource) {
    case 'regions': return join('regions', n)
    case 'destinations': return join('regions', region, n)
    case 'places': return join('regions', region, 'map-places', n)
    case 'categories': return join('culture', n)
    case 'articles': return join('culture', names.category || 'other', n)
    case 'blog': return join('blog', n)
    case 'testimonials': return 'testimonials'
    case 'tripRoutes': return join('trip-routes', n)
    case 'stays': return join('stays', region, n)
    case 'rooms': return join('stays', 'rooms', n)
    case 'tours': return join('tours', n)
    case 'agency': return join('agencies', n)
    default: return join(resource || 'general') || 'general'
  }
}
