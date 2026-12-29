const router = require('express').Router();
const c = require('../controllers/agencyController');
const v = require('../validators/agencyValidators');
const validate = require('../middlewares/validate');
const { upload } = require('../utils/documentUpload');
const { authenticate, authorize, can } = require('../middlewares/auth');

const agency = [authenticate, authorize('agency')];
const moderator = [authenticate, can('agency:moderate')];

// Public directory (verified agencies only) and packages
router.get('/agencies', validate(v.agencyList), c.listAgencies);
router.get('/agencies/manage', ...moderator, validate(v.agencyList), c.manageList);
router.get('/agencies/manage/:id', ...moderator, validate(v.idP), c.manageGet);
router.patch('/agencies/:id/verify', ...moderator, validate(v.verify), c.verify);
router.get('/agencies/:id/documents/:docId', ...moderator, validate(v.docModerator), c.openDocModerator);
router.get('/agencies/:slug', validate(v.slugP), c.getAgency);
const pkgModerator = [authenticate, can('package:moderate')];
router.get('/packages/manage', ...pkgModerator, validate(v.pkgManage), c.managePackages);
router.get('/packages/:id/admin', ...pkgModerator, validate(v.idP), c.adminPackage);
router.patch('/packages/:id/admin', ...pkgModerator, validate(v.pkgUpdate), c.adminUpdatePackage);
router.patch('/packages/:id/status', ...pkgModerator, validate(v.pkgStatus), c.adminPackageStatus);
router.delete('/packages/:id/admin', ...pkgModerator, validate(v.idP), c.adminRemovePackage);
router.get('/packages', validate(v.pkgList), c.listPackages);
router.get('/packages/:slug', validate(v.slugP), c.getPackage);

// Agency dashboard
router.post('/agency', ...agency, validate(v.agencyCreate), c.createMine);
router.get('/agency/me', ...agency, c.getMine);
router.patch('/agency/me', ...agency, validate(v.agencyUpdate), c.updateMine);
router.post('/agency/me/documents', ...agency, upload, validate(v.docUpload), c.addDoc);
router.get('/agency/me/documents/:docId', ...agency, validate(v.docParam), c.openOwnDoc);
router.delete('/agency/me/documents/:docId', ...agency, validate(v.docParam), c.removeDoc);

for (const [kind, vc, vu] of [['guides', v.guideCreate, v.guideUpdate], ['vehicles', v.vehicleCreate, v.vehicleUpdate]]) {
  const f = c.fleet(kind);
  router.get(`/agency/me/${kind}`, ...agency, f.list);
  router.post(`/agency/me/${kind}`, ...agency, validate(vc), f.create);
  router.patch(`/agency/me/${kind}/:id`, ...agency, validate(vu), f.update);
  router.delete(`/agency/me/${kind}/:id`, ...agency, validate(v.idP), f.remove);
}

router.get('/agency/me/packages', ...agency, validate(v.pkgList), c.ownPackages);
router.post('/agency/me/packages', ...agency, validate(v.pkgCreate), c.createPackage);
router.get('/agency/me/packages/:id', ...agency, validate(v.idP), c.ownPackage);
router.patch('/agency/me/packages/:id', ...agency, validate(v.pkgUpdate), c.updatePackage);
router.patch('/agency/me/packages/:id/publish', ...agency, validate(v.pkgPublish), c.publishPackage);
router.delete('/agency/me/packages/:id', ...agency, validate(v.idP), c.removePackage);

module.exports = router;
