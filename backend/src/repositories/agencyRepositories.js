const Agency = require('../models/Agency');
const Guide = require('../models/Guide');
const Vehicle = require('../models/Vehicle');
const TourPackage = require('../models/TourPackage');

const agencies = {
  create: (d) => Agency.create(d),
  findById: (id) => Agency.findById(id),
  findByOwner: (ownerId) => Agency.findOne({ owner: ownerId }),
  findApprovedBySlug: (slug) => Agency.findOne({ slug, verification: 'approved' }).select('-documents').populate('region', 'name slug').lean(),
  slugExists: (slug, exceptId) => Agency.exists({ slug, ...(exceptId && { _id: { $ne: exceptId } }) }),
  approvedIds: () => Agency.find({ verification: 'approved' }).distinct('_id'),
  idBySlug: async (slug) => (await Agency.findOne({ slug }).select('_id').lean())?._id || null,
  async list({ filter, sort, skip, limit, select = '-documents -description', populate = [{ path: 'region', select: 'name slug' }] }) {
    const [items, total] = await Promise.all([
      Agency.find(filter).select(select).populate(populate).sort(sort).skip(skip).limit(limit).lean(),
      Agency.countDocuments(filter),
    ]);
    return { items, total };
  },
  update: (id, patch) => Agency.findByIdAndUpdate(id, patch, { returnDocument: 'after', runValidators: true }),
};

// Guides and vehicles are agency-scoped lists with identical access patterns.
const scoped = (Model) => ({
  list: (agencyId) => Model.find({ agency: agencyId }).sort('-createdAt').lean(),
  create: (d) => Model.create(d),
  findOwned: (id, agencyId) => Model.findOne({ _id: id, agency: agencyId }),
  update: (id, patch) => Model.findByIdAndUpdate(id, patch, { returnDocument: 'after', runValidators: true }),
  remove: (id) => Model.findByIdAndDelete(id),
});

const packages = {
  create: (d) => TourPackage.create(d),
  findById: (id) => TourPackage.findById(id),
  findOwned: (id, agencyId) => TourPackage.findOne({ _id: id, agency: agencyId }),
  slugExists: (slug, exceptId) => TourPackage.exists({ slug, ...(exceptId && { _id: { $ne: exceptId } }) }),
  findPublicBySlug: (slug, approvedIds) => TourPackage.findOne({ slug, status: 'published', agency: { $in: approvedIds } })
    .populate('agency', 'name slug logo contact rating verification')
    .populate('destinations', 'name slug images category location summary').lean(),
  async list({ filter, sort, skip, limit, select = '-description -itinerary', populate = [{ path: 'agency', select: 'name slug logo' }] }) {
    const [items, total] = await Promise.all([
      TourPackage.find(filter).select(select).populate(populate).sort(sort).skip(skip).limit(limit).lean(),
      TourPackage.countDocuments(filter),
    ]);
    return { items, total };
  },
  update: (id, patch) => TourPackage.findByIdAndUpdate(id, patch, { returnDocument: 'after', runValidators: true }),
  // Atomic capacity change: refuses to drop below the seats already booked.
  changeCapacity: (id, oldMax, newMax) => TourPackage.findOneAndUpdate(
    { _id: id, maxCapacity: oldMax, availableSeats: { $gte: oldMax - newMax } },
    { $set: { maxCapacity: newMax }, $inc: { availableSeats: newMax - oldMax } }, { returnDocument: 'after' }),
  remove: (id) => TourPackage.findByIdAndDelete(id),
  countByAgency: (agencyId) => TourPackage.countDocuments({ agency: agencyId }),
};

module.exports = { agencies, guides: scoped(Guide), vehicles: scoped(Vehicle), packages };
