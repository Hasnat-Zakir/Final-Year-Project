const router = require('express').Router();
const c = require('../controllers/userController');
const v = require('../validators/userValidators');
const validate = require('../middlewares/validate');
const { authenticate, can } = require('../middlewares/auth');

router.use(authenticate);
router.get('/permissions', can('role:manage', 'user:write'), c.permissions);
router.get('/roles', can('user:read', 'role:manage'), c.roles);
router.post('/roles', can('role:manage'), validate(v.roleCreate), c.createRole);
router.patch('/roles/:id', can('role:manage'), validate(v.roleUpdate), c.updateRole);
router.delete('/roles/:id', can('role:manage'), validate(v.idOnly), c.removeRole);

router.get('/', can('user:read'), validate(v.list), c.list);
router.get('/:id', can('user:read'), validate(v.idOnly), c.get);
router.patch('/:id', can('user:write'), validate(v.update), c.update);
router.delete('/:id', can('user:write'), validate(v.idOnly), c.remove);

module.exports = router;
