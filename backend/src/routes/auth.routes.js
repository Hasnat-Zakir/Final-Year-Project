const router = require('express').Router();
const c = require('../controllers/authController');
const v = require('../validators/authValidators');
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/auth');
const { authLimiter, requireTrustedOrigin } = require('../middlewares/security');

router.post('/register', authLimiter, validate(v.register), c.register);
router.post('/login', authLimiter, validate(v.login), c.login);
router.post('/refresh', requireTrustedOrigin, c.refresh);
router.post('/logout', requireTrustedOrigin, c.logout);
router.post('/forgot-password', authLimiter, validate(v.forgot), c.forgot);
router.post('/reset-password', authLimiter, validate(v.reset), c.reset);
router.get('/me', authenticate, c.me);
router.patch('/me', authenticate, validate(v.profile), c.updateMe);
router.post('/change-password', authenticate, validate(v.changePassword), c.changePassword);

module.exports = router;
