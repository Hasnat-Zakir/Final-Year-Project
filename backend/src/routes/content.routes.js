const router = require('express').Router();
const controller = require('../controllers/contentController');
const services = require('../services/contentServices');
const validators = require('../validators/contentValidators');
const validate = require('../middlewares/validate');
const { authenticate, can } = require('../middlewares/auth');

const staff = [authenticate, can('content:manage')];

// Same REST shape for every content type:
//   GET /x (public, published)  GET /x/:slug  |  staff: GET /x/manage, GET /x/manage/:id, POST, PATCH /:id, PATCH /:id/publish, DELETE /:id
function crud(path, key) {
  const c = controller(services[key]);
  const v = validators[key];
  router.get(`/${path}`, validate(v.list), c.list);
  router.get(`/${path}/manage`, ...staff, validate(v.list), c.manageList);
  router.get(`/${path}/manage/:id`, ...staff, validate(v.byId), c.manageGet);
  router.get(`/${path}/:slug`, validate(v.bySlug), c.bySlug);
  router.post(`/${path}`, ...staff, validate(v.create), c.create);
  router.patch(`/${path}/:id/publish`, ...staff, validate(v.publish), c.publish);
  router.patch(`/${path}/:id`, ...staff, validate(v.update), c.update);
  router.delete(`/${path}/:id`, ...staff, validate(v.byId), c.remove);
}

crud('regions', 'regions');
crud('destinations', 'destinations');
crud('culture/categories', 'categories');
crud('culture/articles', 'articles');
crud('blog', 'blog');
crud('faqs', 'faqs');
crud('testimonials', 'testimonials');
crud('emergency-contacts', 'emergency');
crud('map-places', 'places');
crud('trip-routes', 'tripRoutes');

module.exports = router;
