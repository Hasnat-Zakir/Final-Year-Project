const SosAlert = require('../models/SosAlert');
const Agency = require('../models/Agency');
const trackingSvc = require('./trackingService');
const notifications = require('./notificationService');
const bus = require('../sockets/bus');
const ApiError = require('../utils/ApiError');
const { hasPermission } = require('../middlewares/auth');
const { parsePagination, buildMeta } = require('../utils/pagination');

const POP = [{ path: 'user', select: 'name phone email' }, { path: 'trip', select: 'tripId status' }];

async function raise(user, code, { message = '', lat, lng }) {
  const { trip, role } = await trackingSvc.requireAccess(user, code);
  if (role !== 'tourist') throw ApiError.forbidden('Only travellers can raise an SOS');
  if (['completed', 'cancelled'].includes(trip.status)) throw ApiError.conflict('This trip is over');
  if (await SosAlert.exists({ trip: trip._id, user: user._id, status: { $ne: 'resolved' } })) throw ApiError.conflict('You already have an open SOS for this trip. Your agency has been alerted.');
  const alert = await SosAlert.create({ trip: trip._id, agency: trip.agency, user: user._id, message, lat, lng });
  const payload = { _id: alert._id, tripId: trip.tripId, name: user.name, phone: user.phone, message, lat, lng, at: alert.createdAt };
  bus.emit(bus.rooms(trip.tripId).staff, 'sos:new', payload);
  await notifications.toAgencyOwner(trip.agency, { type: 'sos', title: `SOS from ${user.name}`, message: message || 'Emergency alert raised', link: '/agency/sos' });
  // The traveller gets the guide contacts straight away.
  return { ...alert.toObject(), guides: trip.guides.map((g) => ({ name: g.name, phone: g.phone })) };
}

const listMine = (user) => SosAlert.find({ user: user._id }).populate('trip', 'tripId status').sort('-createdAt').limit(50).lean();

async function listForAgency(user, query) {
  const a = await Agency.findOne({ owner: user._id }).select('_id').lean();
  if (!a) throw ApiError.notFound('Create your agency profile first');
  return page({ agency: a._id }, query);
}
const listAll = (query) => page({}, query);
async function page(base, query) {
  const p = parsePagination(query);
  const filter = { ...base, ...(query.status && { status: query.status }) };
  const [items, total] = await Promise.all([SosAlert.find(filter).populate(POP).sort('-createdAt').skip(p.skip).limit(p.limit).lean(), SosAlert.countDocuments(filter)]);
  return { items, meta: buildMeta(total, p) };
}

async function setStatus(user, id, status) {
  const alert = await SosAlert.findById(id);
  if (!alert) throw ApiError.notFound('Alert not found');
  const a = user.role.name === 'agency' && await Agency.findOne({ owner: user._id }).select('_id').lean();
  if (!hasPermission(user, 'tracking:view:any') && !(a && String(a._id) === String(alert.agency))) throw ApiError.forbidden();
  const from = status === 'acknowledged' ? ['open'] : ['open', 'acknowledged'];
  const updated = await SosAlert.findOneAndUpdate({ _id: id, status: { $in: from } }, { status, handledBy: user._id, handledAt: new Date() }, { returnDocument: 'after' }).lean();
  if (!updated) throw ApiError.conflict(`Alert is already ${alert.status}`);
  await notifications.notify(alert.user, { type: 'sos_update', title: status === 'acknowledged' ? 'Your SOS was received' : 'Your SOS was marked resolved', message: 'Your agency is handling it.', link: '/dashboard/trips' });
  return updated;
}

module.exports = { raise, listMine, listForAgency, listAll, setStatus };
