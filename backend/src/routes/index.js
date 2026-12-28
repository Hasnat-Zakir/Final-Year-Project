const router = require('express').Router();

// Reports 503 when the database is not connected, so the host can see that the API is unhealthy.
router.get('/health', (req, res) => {
  const db = require('mongoose').connection.readyState === 1;
  res.status(db ? 200 : 503).json({ success: db, data: { status: db ? 'ok' : 'database_unavailable', database: db ? 'connected' : 'disconnected', time: new Date().toISOString() } });
});

router.use('/auth', require('./auth.routes'));
router.use('/users', require('./user.routes'));
router.use('/', require('./seo.routes'));
router.use('/', require('./cms.routes'));
router.use('/', require('./content.routes'));
router.use('/', require('./accommodation.routes'));
router.use('/', require('./agency.routes'));
router.use('/', require('./booking.routes'));
router.use('/', require('./map.routes'));
router.use('/', require('./tracking.routes'));
router.use('/', require('./weather.routes'));
router.use('/', require('./review.routes'));
router.use('/', require('./notification.routes'));
router.use('/', require('./sos.routes'));
router.use('/', require('./planner.routes'));
router.use('/', require('./tripBooking.routes'));
router.use('/', require('./contact.routes'));
router.use('/', require('./admin.routes'));

module.exports = router;
