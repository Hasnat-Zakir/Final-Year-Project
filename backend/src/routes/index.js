const router = require('express').Router();

router.get('/health', (req, res) => res.json({ success: true, data: { status: 'ok', time: new Date().toISOString() } }));

router.use('/auth', require('./auth.routes'));
router.use('/users', require('./user.routes'));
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
router.use('/', require('./admin.routes'));

module.exports = router;
