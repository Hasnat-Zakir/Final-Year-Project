const router = require('express').Router();
const c = require('../controllers/accommodationController');
const v = require('../validators/accommodationValidators');
const validate = require('../middlewares/validate');
const { authenticate, authorize, can } = require('../middlewares/auth');

const owner = [authenticate, authorize('hotel_owner')];
const tourist = [authenticate, authorize('tourist')];
const moderator = [authenticate, can('property:moderate')];

// Public discovery
router.get('/properties', validate(v.publicList), c.listPublic);
router.get('/properties/manage', ...moderator, validate(v.publicList), c.listAll);
router.patch('/properties/:id/verify', ...moderator, validate(v.verify), c.verify);
router.delete('/properties/:id/admin', ...moderator, validate(v.id), c.adminRemove);
router.get('/properties/:slug', validate(v.slug), c.getPublic);
router.get('/properties/:slug/availability', validate(v.availability), c.availability);

// Owner dashboard: own properties, rooms, booking requests
router.get('/owner/properties', ...owner, validate(v.publicList), c.listOwn);
router.post('/owner/properties', ...owner, validate(v.propertyCreate), c.create);
router.get('/owner/properties/:id', ...owner, validate(v.id), c.getOwn);
router.patch('/owner/properties/:id', ...owner, validate(v.propertyUpdate), c.update);
router.patch('/owner/properties/:id/publish', ...owner, validate(v.publish), c.publish);
router.delete('/owner/properties/:id', ...owner, validate(v.id), c.remove);
router.get('/owner/properties/:id/rooms', ...owner, validate(v.id), c.listRooms);
router.post('/owner/properties/:id/rooms', ...owner, validate(v.roomCreate), c.createRoom);
router.patch('/owner/rooms/:roomId', ...owner, validate(v.roomUpdate), c.updateRoom);
router.delete('/owner/rooms/:roomId', ...owner, validate(v.roomId), c.removeRoom);
router.get('/owner/room-bookings', ...owner, validate(v.bookingList), c.ownerBookings);
router.patch('/owner/room-bookings/:id/accept', ...owner, validate(v.bookingAction), c.accept);
router.patch('/owner/room-bookings/:id/reject', ...owner, validate(v.bookingAction), c.reject);

// Tourist booking requests
router.post('/room-bookings', ...tourist, validate(v.bookingCreate), c.requestBooking);
router.get('/room-bookings/mine', ...tourist, validate(v.bookingList), c.myBookings);
// Guest or owner may cancel (service checks which)
router.patch('/room-bookings/:id/cancel', authenticate, authorize('tourist', 'hotel_owner'), validate(v.bookingAction), c.cancel);

module.exports = router;
