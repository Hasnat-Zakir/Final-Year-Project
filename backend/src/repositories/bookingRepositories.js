const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const PaymentMethod = require('../models/PaymentMethod');
const Trip = require('../models/Trip');
const TourPackage = require('../models/TourPackage');

const bookingPopulate = [
  { path: 'package', select: 'title slug departureDate returnDate durationDays images status' },
  { path: 'agency', select: 'name slug contact' },
  { path: 'tourist', select: 'name email phone' },
];

const bookings = {
  create: (d) => Booking.create(d),
  findById: (id) => Booking.findById(id),
  getDetailed: (id) => Booking.findById(id).populate(bookingPopulate).lean(),
  hasActive: (touristId, packageId) => Booking.exists({ tourist: touristId, package: packageId, status: { $in: ['requested', 'accepted', 'confirmed'] } }),
  async list({ filter, skip, limit, sort = '-createdAt' }) {
    const [items, total] = await Promise.all([
      Booking.find(filter).populate(bookingPopulate).sort(sort).skip(skip).limit(limit).lean(),
      Booking.countDocuments(filter),
    ]);
    return { items, total };
  },
  // Atomic transition guarded by current status (and optionally paymentStatus). Returns the BEFORE document or null.
  transition(id, where, set) {
    return Booking.findOneAndUpdate({ _id: id, ...where }, { $set: set }, { returnDocument: 'before' });
  },
  set: (id, set) => Booking.updateOne({ _id: id }, { $set: set }),
  // Accepted-but-unpaid holds whose payment window has closed.
  expiredHolds: (now) => Booking.find({ status: 'accepted', paymentStatus: { $in: ['unpaid', 'rejected'] }, paymentDeadline: { $lte: now } }).select('_id').lean(),
  hasActiveForPackage: (packageId) => Booking.exists({ package: packageId, status: { $in: ['requested', 'accepted', 'confirmed'] } }),
};

const seats = {
  // Atomic: deducts only if enough seats remain.
  reserve: (packageId, n) => TourPackage.findOneAndUpdate({ _id: packageId, availableSeats: { $gte: n } }, { $inc: { availableSeats: -n } }, { returnDocument: 'after' }),
  release: (packageId, n) => TourPackage.updateOne({ _id: packageId }, { $inc: { availableSeats: n } }),
  findPackage: (id) => TourPackage.findById(id),
};

const payments = {
  create: (d) => Payment.create(d),
  findById: (id) => Payment.findById(id),
  findOneByBooking: (bookingId, filter = {}) => Payment.findOne({ booking: bookingId, ...filter }).sort('-createdAt'),
  byBooking: (bookingId) => Payment.find({ booking: bookingId }).select('-receipt.key -activeRef').sort('-createdAt').lean(),
  transition(id, from, set, push) {
    const update = { $set: set };
    if (push) update.$push = { history: push };
    if (set.status === 'rejected') update.$unset = { activeRef: 1 };
    return Payment.findOneAndUpdate({ _id: id, status: from }, update, { returnDocument: 'after' });
  },
  async list({ filter, skip, limit, sort = '-createdAt' }) {
    const [items, total] = await Promise.all([
      Payment.find(filter).select('-receipt.key -activeRef').populate('tourist', 'name email').populate({ path: 'booking', select: 'tripId seats totalAmount status package', populate: { path: 'package', select: 'title slug' } })
        .populate('agency', 'name slug').sort(sort).skip(skip).limit(limit).lean(),
      Payment.countDocuments(filter),
    ]);
    return { items, total };
  },
  report: () => Payment.aggregate([{ $group: { _id: { status: '$status', method: '$method' }, count: { $sum: 1 }, amount: { $sum: '$amount' } } }]),
};

const methods = {
  list: (filter = {}) => PaymentMethod.find(filter).sort('type').lean(),
  findByType: (type) => PaymentMethod.findOne({ type }).lean(),
  upsert: (type, data) => PaymentMethod.findOneAndUpdate({ type }, { $set: data }, { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }).lean(),
};

const trips = {
  // One trip per package; first writer wins, everyone gets the same document back.
  ensure: (pkg, tripId) => Trip.findOneAndUpdate({ package: pkg._id }, { $setOnInsert: { tripId, package: pkg._id, agency: pkg.agency } }, { upsert: true, returnDocument: 'after' }).lean(),
  exists: (tripId) => Trip.exists({ tripId }),
};

module.exports = { bookings, seats, payments, methods, trips };
