const router = require('express').Router();
const c = require('../controllers/bookingController');
const v = require('../validators/bookingValidators');
const validate = require('../middlewares/validate');
const { upload } = require('../utils/documentUpload');
const { authenticate, authorize, can } = require('../middlewares/auth');

const tourist = [authenticate, authorize('tourist')];
const agency = [authenticate, authorize('agency')];

// Payment accounts: public read of enabled methods; edits need payment:settings
router.get('/payment-methods', c.methodsPublic);
router.get('/payment-methods/manage', authenticate, can('payment:settings'), c.methodsAll);
router.put('/payment-methods/:type', authenticate, can('payment:settings'), validate(v.methodUpsert), c.methodUpsert);

// Tourist bookings
router.post('/bookings', ...tourist, validate(v.bookingCreate), c.request);
router.get('/bookings/mine', ...tourist, validate(v.bookingList), c.mine);
router.get('/bookings/manage', authenticate, can('booking:read:any'), validate(v.bookingList), c.allBookings);
router.get('/bookings/:id', authenticate, validate(v.idP), c.one); // tourist, owning agency or booking:read:any (checked in service)
router.patch('/bookings/:id/cancel', authenticate, authorize('tourist', 'agency'), validate(v.note), c.cancel);
router.post('/bookings/:id/payments', ...tourist, upload, validate(v.paymentSubmit), c.submitPayment);
router.get('/payments/mine', ...tourist, validate(v.paymentList), c.myPayments);

// Agency booking desk
router.get('/agency/me/bookings', ...agency, validate(v.bookingList), c.agencyList);
router.patch('/agency/me/bookings/:id/accept', ...agency, validate(v.note), c.accept);
router.patch('/agency/me/bookings/:id/reject', ...agency, validate(v.note), c.reject);
router.patch('/agency/me/bookings/:id/complete', ...agency, validate(v.idP), c.complete);
router.get('/agency/me/payments', ...agency, validate(v.paymentList), c.agencyPayments);

// Payment review (owning agency or finance admin; checked in service)
router.get('/payments/manage', authenticate, can('payment:verify:any'), validate(v.paymentList), c.allPayments);
router.get('/payments/report', authenticate, can('payment:verify:any'), c.report);
router.patch('/payments/:id/verify', authenticate, authorize('agency', 'super_admin', 'admin'), validate(v.note), c.verify);
router.patch('/payments/:id/reject', authenticate, authorize('agency', 'super_admin', 'admin'), validate(v.paymentReject), c.rejectPayment);
router.patch('/payments/:id/refund', authenticate, authorize('agency', 'super_admin', 'admin'), validate(v.note), c.refund);
router.get('/payments/:id/receipt', authenticate, validate(v.idP), c.receipt);

module.exports = router;
