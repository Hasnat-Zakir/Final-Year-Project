const Property = require('../models/Property');
const Room = require('../models/Room');
const RoomBooking = require('../models/RoomBooking');
const RoomInventory = require('../models/RoomInventory');

const properties = {
  create: (d) => Property.create(d),
  findById: (id) => Property.findById(id),
  findPublicBySlug: (slug) => Property.findOne({ slug, status: 'published', verification: 'approved' })
    .populate('region', 'name slug').populate('owner', 'name').lean(),
  slugExists: (slug, exceptId) => Property.exists({ slug, ...(exceptId && { _id: { $ne: exceptId } }) }),
  async list({ filter, sort, skip, limit, populate = { path: 'region', select: 'name slug' } }) {
    const [items, total] = await Promise.all([
      Property.find(filter).select('-description').populate(populate).sort(sort).skip(skip).limit(limit).lean(),
      Property.countDocuments(filter),
    ]);
    return { items, total };
  },
  update: (id, patch) => Property.findByIdAndUpdate(id, patch, { returnDocument: 'after', runValidators: true }),
  remove: (id) => Property.findByIdAndDelete(id),
  setPriceFrom: (id, price) => Property.updateOne({ _id: id }, { $set: { priceFrom: price } }),
};

const rooms = {
  create: (d) => Room.create(d),
  findById: (id) => Room.findById(id),
  byProperty: (propertyId, { activeOnly = false } = {}) => Room.find({ property: propertyId, ...(activeOnly && { active: true }) }).sort('pricePerNight').lean(),
  update: (id, patch) => Room.findByIdAndUpdate(id, patch, { returnDocument: 'after', runValidators: true }),
  remove: (id) => Room.findByIdAndDelete(id),
  async minActivePrice(propertyId) {
    const r = await Room.findOne({ property: propertyId, active: true }).sort('pricePerNight').select('pricePerNight').lean();
    return r ? r.pricePerNight : null;
  },
  removeByProperty: (propertyId) => Room.deleteMany({ property: propertyId }),
};

const bookings = {
  create: (d) => RoomBooking.create(d),
  findById: (id) => RoomBooking.findById(id),
  // Atomic status transition: succeeds only if the booking is still in one of `from`. Returns the document as it was BEFORE the change (or null).
  transition: (id, from, set) => RoomBooking.findOneAndUpdate({ _id: id, status: { $in: from } }, { $set: set }, { returnDocument: 'before' }),
  async list({ filter, skip, limit, sort = '-createdAt' }) {
    const [items, total] = await Promise.all([
      RoomBooking.find(filter).populate('property', 'name slug').populate('room', 'name type').populate('guest', 'name email phone').sort(sort).skip(skip).limit(limit).lean(),
      RoomBooking.countDocuments(filter),
    ]);
    return { items, total };
  },
  hasActive: (propertyId) => RoomBooking.exists({ property: propertyId, status: { $in: ['requested', 'accepted'] }, checkOut: { $gte: new Date() } }),
};

const inventory = {
  // Highest number of units already booked on any night in the range, per room.
  async peakBooked(roomIds, checkIn, checkOut) {
    const rows = await RoomInventory.aggregate([
      { $match: { room: { $in: roomIds }, date: { $gte: checkIn, $lt: checkOut } } },
      { $group: { _id: '$room', peak: { $max: '$booked' } } },
    ]);
    return new Map(rows.map((r) => [String(r._id), r.peak]));
  },
  // Reserve `units` on every night, or none. Returns false if any night lacks capacity.
  async reserve(roomId, nights, units, totalUnits) {
    const done = [];
    for (const date of nights) {
      try {
        await RoomInventory.updateOne({ room: roomId, date, booked: { $lte: totalUnits - units } }, { $inc: { booked: units } }, { upsert: true });
        done.push(date);
      } catch (e) {
        await inventory.release(roomId, done, units);
        if (e.code === 11000) return false; // row exists and is too full
        throw e;
      }
    }
    return true;
  },
  release: (roomId, nights, units) => (nights.length ? RoomInventory.updateMany({ room: roomId, date: { $in: nights } }, { $inc: { booked: -units } }) : null),
};

module.exports = { properties, rooms, bookings, inventory };
