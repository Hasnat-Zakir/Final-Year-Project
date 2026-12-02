const Trip = require('../models/Trip');
const Agency = require('../models/Agency');
const Guide = require('../models/Guide');
const Vehicle = require('../models/Vehicle');
const Booking = require('../models/Booking');
const TripConsent = require('../models/TripConsent');
const LiveLocation = require('../models/LiveLocation');
const bus = require('../sockets/bus');
const ApiError = require('../utils/ApiError');
const { hasPermission } = require('../middlewares/auth');
const { today } = require('../utils/dates');
const { notifyMany } = require('./notificationService');

const POPULATE = [
  { path: 'package', select: 'title slug departureDate returnDate' },
  { path: 'guides', select: 'name phone languages' },
  { path: 'vehicles', select: 'type plate capacity driverName driverPhone' },
];
const loadTrip = async (code) => {
  const trip = await Trip.findOne({ tripId: String(code).toUpperCase() }).populate(POPULATE);
  if (!trip) throw ApiError.notFound('Trip not found');
  return trip;
};
const idOf = (v) => String(v?._id || v);

// Who is this user on this trip? 'agency' (owner), 'admin' (tracking:view:any), 'tourist' (confirmed booking) or null.
async function access(user, trip) {
  if (hasPermission(user, 'tracking:view:any')) return 'admin';
  if (user.role.name === 'agency') {
    const a = await Agency.findOne({ owner: user._id }).select('_id').lean();
    return a && String(a._id) === idOf(trip.agency) ? 'agency' : null;
  }
  if (user.role.name === 'tourist' && await Booking.exists({ tourist: user._id, trip: trip._id, status: 'confirmed' })) return 'tourist';
  return null;
}
async function requireAccess(user, code) {
  const trip = await loadTrip(code);
  const role = await access(user, trip);
  if (!role) throw ApiError.notFound('Trip not found'); // do not reveal that the trip exists
  return { trip, role };
}
const requireOwner = async (user, code) => {
  const { trip, role } = await requireAccess(user, code);
  if (role !== 'agency') throw ApiError.forbidden('Only the trip\'s agency can do this');
  return trip;
};

const view = (t) => ({ tripId: t.tripId, status: t.status, package: t.package, guides: t.guides, vehicles: t.vehicles });

// ---- Agency: trip management ----
async function listForAgency(user) {
  const a = await Agency.findOne({ owner: user._id }).select('_id').lean();
  if (!a) throw ApiError.notFound('Create your agency profile first');
  const trips = await Trip.find({ agency: a._id }).populate(POPULATE).sort('-createdAt').lean();
  const counts = await Booking.aggregate([{ $match: { trip: { $in: trips.map((t) => t._id) }, status: 'confirmed' } }, { $group: { _id: '$trip', travellers: { $sum: '$seats' } } }]);
  return trips.map((t) => ({ ...view(t), travellers: counts.find((c) => String(c._id) === String(t._id))?.travellers || 0 }));
}

async function assign(user, code, { guides = [], vehicles = [] }) {
  const trip = await requireOwner(user, code);
  if (['completed', 'cancelled'].includes(trip.status)) throw ApiError.conflict(`Trip is ${trip.status}`);
  const [g, v] = await Promise.all([
    Guide.countDocuments({ _id: { $in: guides }, agency: trip.agency, active: true }),
    Vehicle.countDocuments({ _id: { $in: vehicles }, agency: trip.agency, active: true }),
  ]);
  if (g !== new Set(guides).size || v !== new Set(vehicles).size) throw ApiError.badRequest('Guides and vehicles must be active and belong to your agency');
  trip.guides = guides; trip.vehicles = vehicles;
  await trip.save();
  return view(await loadTrip(code));
}

async function start(user, code) {
  const trip = await requireOwner(user, code);
  if (trip.status !== 'scheduled') throw ApiError.conflict(`Trip is already ${trip.status}`);
  if (!trip.guides.length) throw ApiError.badRequest('Assign at least one guide before starting the trip');
  const depart = new Date(trip.package.departureDate);
  if (new Date(today()).getTime() < depart.getTime() - 86400000) throw ApiError.badRequest('Tracking can start one day before departure');
  const moved = await Trip.findOneAndUpdate({ _id: trip._id, status: 'scheduled' }, { status: 'active' });
  if (!moved) throw ApiError.conflict('Trip already started');
  bus.emit(bus.rooms(trip.tripId).members, 'trip:status', { tripId: trip.tripId, status: 'active' });
  const travellers = await Booking.distinct('tourist', { trip: trip._id, status: 'confirmed' });
  notifyMany(travellers, { type: 'trip_started', title: 'Your trip has started', message: 'Live tracking is now available. Sharing your location is optional.', link: `/dashboard/trips/${trip.tripId}` });
  return view(await loadTrip(code));
}

async function end(user, code) {
  const trip = await requireOwner(user, code);
  const moved = await Trip.findOneAndUpdate({ _id: trip._id, status: 'active' }, { status: 'completed' });
  if (!moved) throw ApiError.conflict('Only an active trip can be ended');
  await LiveLocation.deleteMany({ trip: trip._id }); // tracking data is wiped when the trip ends
  bus.emit(bus.rooms(trip.tripId).members, 'trip:status', { tripId: trip.tripId, status: 'completed' });
  bus.closeTrip(trip.tripId);
  return view(await loadTrip(code));
}

// ---- Tourist: trips and consent ----
async function listMine(user) {
  const ids = await Booking.distinct('trip', { tourist: user._id, status: 'confirmed', trip: { $ne: null } });
  const trips = await Trip.find({ _id: { $in: ids } }).populate(POPULATE).sort('-createdAt').lean();
  const consents = await TripConsent.find({ user: user._id, trip: { $in: ids } }).lean();
  return trips.map((t) => ({ ...view(t), sharing: !!consents.find((c) => String(c.trip) === String(t._id))?.granted }));
}
async function getConsent(user, code) {
  const { trip, role } = await requireAccess(user, code);
  if (role !== 'tourist') throw ApiError.forbidden('Only travellers on this trip give consent');
  return { granted: !!(await TripConsent.findOne({ trip: trip._id, user: user._id }))?.granted };
}
async function setConsent(user, code, granted) {
  const { trip, role } = await requireAccess(user, code);
  if (role !== 'tourist') throw ApiError.forbidden('Only travellers on this trip give consent');
  await TripConsent.updateOne({ trip: trip._id, user: user._id }, { $set: { granted } }, { upsert: true });
  if (!granted) { // revoking stops sharing immediately and erases the stored position
    await LiveLocation.deleteOne({ trip: trip._id, user: user._id });
    bus.emit(bus.rooms(trip.tripId).staff, 'location:removed', { userId: String(user._id) });
  }
  return { granted };
}

// ---- Live data ----
const present = (l) => ({ userId: String(l.user), kind: l.kind, name: l.name, lat: l.lat, lng: l.lng, accuracy: l.accuracy, at: l.updatedAt });

async function snapshot(user, code) {
  const { trip, role } = await requireAccess(user, code);
  const filter = { trip: trip._id, ...(role === 'tourist' && { $or: [{ kind: 'leader' }, { user: user._id }] }) };
  const locations = (await LiveLocation.find(filter).lean()).map(present);
  return { trip: view(trip), role, locations };
}

async function updateLocation(user, code, { lat, lng, accuracy }) {
  const { trip, role } = await requireAccess(user, code);
  if (role === 'admin') throw ApiError.forbidden('Viewers cannot share a location');
  if (trip.status !== 'active') throw ApiError.conflict('Tracking is not active for this trip');
  if (role === 'tourist' && !(await TripConsent.exists({ trip: trip._id, user: user._id, granted: true }))) throw ApiError.forbidden('Location sharing consent has not been given');
  const kind = role === 'agency' ? 'leader' : 'tourist';
  const doc = await LiveLocation.findOneAndUpdate({ trip: trip._id, user: user._id },
    { $set: { kind, name: user.name, lat, lng, accuracy, updatedAt: new Date() } }, { upsert: true, returnDocument: 'after' }).lean();
  const payload = present(doc);
  const rooms = bus.rooms(trip.tripId);
  bus.emit(rooms.staff, 'location:update', payload);
  if (kind === 'leader') bus.emit(rooms.members, 'location:update', payload);
  return payload;
}

async function stopSharing(user, code) {
  const { trip } = await requireAccess(user, code);
  await LiveLocation.deleteOne({ trip: trip._id, user: user._id });
  bus.emit(bus.rooms(trip.tripId).staff, 'location:removed', { userId: String(user._id) });
  bus.emit(bus.rooms(trip.tripId).members, 'location:removed', { userId: String(user._id) });
}

module.exports = { requireAccess, listForAgency, assign, start, end, listMine, getConsent, setConsent, snapshot, updateLocation, stopSharing };
