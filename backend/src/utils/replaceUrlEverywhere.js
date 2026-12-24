const mongoose = require('mongoose');

// Collections that can hold image URLs (content, listings, homepage, settings...).
const MODELS = ['Region', 'Destination', 'CulturalCategory', 'CulturalArticle', 'BlogPost', 'Testimonial', 'MapPlace', 'TripRoute', 'Property', 'Room',
  'TourPackage', 'Agency', 'PaymentMethod', 'HomepageSection', 'WebsiteSettings', 'Page', 'User'];

// Replace every string that contains oldUrl (also inside HTML bodies) in all those collections.
// Only string leaves change; dates and ids are left untouched. Returns how many documents changed.
async function replaceUrlEverywhere(oldUrl, newUrl) {
  let changed = 0;
  const walk = (v) => {
    if (typeof v === 'string') return v.includes(oldUrl) ? v.split(oldUrl).join(newUrl) : v;
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object' && v.constructor === Object) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  for (const name of MODELS) {
    let Model; try { Model = mongoose.model(name); } catch { continue; } // model not loaded in this process
    for (const doc of await Model.collection.find({}).toArray()) {
      const next = walk(doc);
      if (JSON.stringify(next) !== JSON.stringify(doc)) { await Model.collection.replaceOne({ _id: doc._id }, next); changed += 1; }
    }
  }
  return changed;
}

// Where an image URL is used: the first matching document, as { model, doc }.
async function findUsage(url) {
  for (const name of MODELS) {
    let Model; try { Model = mongoose.model(name); } catch { continue; }
    for (const doc of await Model.collection.find({}).toArray()) if (JSON.stringify(doc).includes(url)) return { model: name, doc };
  }
  return null;
}

module.exports = { replaceUrlEverywhere, findUsage, MODELS };
