const NodeCache = require('node-cache');
const User = require('../models/User');
const Destination = require('../models/Destination');
const Region = require('../models/Region');
const CulturalArticle = require('../models/CulturalArticle');
const BlogPost = require('../models/BlogPost');
const Property = require('../models/Property');
const Agency = require('../models/Agency');
const TourPackage = require('../models/TourPackage');
const Booking = require('../models/Booking');
const RoomBooking = require('../models/RoomBooking');
const Payment = require('../models/Payment');
const Review = require('../models/Review');
const SosAlert = require('../models/SosAlert');
const Trip = require('../models/Trip');
const TripBooking = require('../models/TripBooking');
const ContactMessage = require('../models/ContactMessage');
const { toCsv } = require('../utils/csv');

const cache = new NodeCache({ stdTTL: 60 });
const DAY = 86400000;
const toMap = (rows, val = (r) => r.n) => Object.fromEntries(rows.map((r) => [r._id, val(r)]));
const groupCount = (Model, field) => Model.aggregate([{ $group: { _id: `$${field}`, n: { $sum: 1 } } }]).then((rows) => toMap(rows));
const perDay = (Model, match, dateField, sum) => Model.aggregate([
  { $match: match },
  { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: `$${dateField}` } }, v: sum ? { $sum: `$${sum}` } : { $sum: 1 } } },
  { $sort: { _id: 1 } },
]);

// Admin dashboard numbers. Cached for a minute so refreshing the page never hammers the database.
async function overview() {
  const hit = cache.get('overview');
  if (hit) return hit;
  const since = new Date(Date.now() - 30 * DAY);
  const [usersByRole, newUsers, bookingsByStatus, stayByStatus, payByStatus, revenueByDay, bookingsByDay, topPackages,
    destinations, regions, articles, posts, propertiesByVerification, agenciesByVerification, packages, trips, openSos, hiddenReviews, pendingTripBookings, newMessages] = await Promise.all([
    User.aggregate([{ $lookup: { from: 'roles', localField: 'role', foreignField: '_id', as: 'r' } }, { $group: { _id: { $first: '$r.name' }, n: { $sum: 1 } } }]).then((rows) => toMap(rows)),
    User.countDocuments({ createdAt: { $gte: since } }),
    groupCount(Booking, 'status'),
    groupCount(RoomBooking, 'status'),
    Payment.aggregate([{ $group: { _id: '$status', n: { $sum: 1 }, amount: { $sum: '$amount' } } }]).then((rows) => toMap(rows, (r) => ({ count: r.n, amount: r.amount }))),
    perDay(Payment, { status: 'verified', verifiedAt: { $gte: since } }, 'verifiedAt', 'amount'),
    perDay(Booking, { createdAt: { $gte: since } }, 'createdAt'),
    Booking.aggregate([
      { $match: { status: { $in: ['confirmed', 'completed'] } } },
      { $group: { _id: '$package', bookings: { $sum: 1 }, seats: { $sum: '$seats' } } },
      { $sort: { bookings: -1 } }, { $limit: 5 },
      { $lookup: { from: 'tourpackages', localField: '_id', foreignField: '_id', as: 'p' } },
      { $project: { bookings: 1, seats: 1, title: { $first: '$p.title' } } },
    ]),
    Destination.countDocuments({ status: 'published' }), Region.countDocuments({ status: 'published' }),
    CulturalArticle.countDocuments({ status: 'published' }), BlogPost.countDocuments({ status: 'published' }),
    groupCount(Property, 'verification'), groupCount(Agency, 'verification'),
    TourPackage.countDocuments({ status: 'published' }), groupCount(Trip, 'status'),
    SosAlert.countDocuments({ status: { $ne: 'resolved' } }), Review.countDocuments({ status: 'hidden' }),
    TripBooking.countDocuments({ status: 'pending' }), ContactMessage.countDocuments({ status: 'new' }),
  ]);
  const days = Array.from({ length: 30 }, (_, i) => new Date(Date.now() - (29 - i) * DAY).toISOString().slice(0, 10));
  const fill = (rows) => days.map((d) => ({ date: d, value: rows.find((r) => r._id === d)?.v || 0 }));
  const data = {
    generatedAt: new Date(),
    users: { total: Object.values(usersByRole).reduce((a, b) => a + b, 0), byRole: usersByRole, newLast30Days: newUsers },
    content: { destinations, regions, articles, blogPosts: posts, packages },
    listings: { properties: propertiesByVerification, agencies: agenciesByVerification },
    tourBookings: bookingsByStatus, stayBookings: stayByStatus, trips,
    payments: { byStatus: payByStatus, verifiedRevenue: payByStatus.verified?.amount || 0 },
    queues: {
      pendingProperties: propertiesByVerification.pending || 0, pendingAgencies: agenciesByVerification.pending || 0,
      pendingPayments: payByStatus.pending_verification?.count || 0, openSos, hiddenReviews, pendingTripBookings, newMessages,
    },
    series: { bookingsPerDay: fill(bookingsByDay), revenuePerDay: fill(revenueByDay) },
    topPackages,
  };
  cache.set('overview', data);
  return data;
}

const range = ({ from, to }) => (from || to ? { createdAt: { ...(from && { $gte: new Date(from) }), ...(to && { $lte: new Date(new Date(to).getTime() + DAY - 1) }) } } : {});
const MAX_ROWS = 20000;

async function bookingsCsv(query) {
  const rows = await Booking.find(range(query)).populate('tourist', 'name email').populate('package', 'title departureDate').populate('agency', 'name').sort('-createdAt').limit(MAX_ROWS).lean();
  return toCsv([
    { header: 'Created', value: (r) => r.createdAt }, { header: 'Trip ID', value: (r) => r.tripId }, { header: 'Tour', value: (r) => r.package?.title },
    { header: 'Departure', value: (r) => r.package?.departureDate }, { header: 'Agency', value: (r) => r.agency?.name }, { header: 'Tourist', value: (r) => r.tourist?.name },
    { header: 'Tourist email', value: (r) => r.tourist?.email }, { header: 'Seats', value: (r) => r.seats }, { header: 'Total (PKR)', value: (r) => r.totalAmount },
    { header: 'Status', value: (r) => r.status }, { header: 'Payment status', value: (r) => r.paymentStatus },
  ], rows);
}

async function paymentsCsv(query) {
  const rows = await Payment.find(range(query)).populate('tourist', 'name email').populate('agency', 'name').sort('-createdAt').limit(MAX_ROWS).lean();
  return toCsv([
    { header: 'Created', value: (r) => r.createdAt }, { header: 'Agency', value: (r) => r.agency?.name }, { header: 'Tourist', value: (r) => r.tourist?.name },
    { header: 'Method', value: (r) => r.method }, { header: 'Transaction ref', value: (r) => r.transactionRef }, { header: 'Amount (PKR)', value: (r) => r.amount },
    { header: 'Status', value: (r) => r.status }, { header: 'Verified at', value: (r) => r.verifiedAt }, { header: 'Review note', value: (r) => r.reviewNote },
  ], rows);
}

module.exports = { overview, bookingsCsv, paymentsCsv };
