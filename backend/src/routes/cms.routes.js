const router = require('express').Router();
const c = require('../controllers/cmsController');
const v = require('../validators/cmsValidators');
const validate = require('../middlewares/validate');
const upload = require('../middlewares/upload');
const { authenticate, can } = require('../middlewares/auth');

const staff = [authenticate, can('content:manage')];

// Settings (public read, restricted write)
router.get('/settings/public', c.getSettings);
router.patch('/settings', authenticate, can('settings:manage'), validate(v.settings), c.updateSettings);

// Homepage sections: public gets enabled ones; ?all=true is for the builder and needs content:manage
router.get('/homepage-sections', c.listPublicSections);
router.get('/homepage-sections/manage', ...staff, c.listAllSections);
router.post('/homepage-sections', ...staff, validate(v.sectionCreate), c.createSection);
router.patch('/homepage-sections/reorder', ...staff, validate(v.reorder), c.reorderSections);
router.patch('/homepage-sections/:id', ...staff, validate(v.sectionUpdate), c.updateSection);
router.delete('/homepage-sections/:id', ...staff, validate(v.idOnly), c.removeSection);

// Pages
router.get('/pages/slug/:slug', validate(v.pageSlug), c.publicPage);
router.get('/pages', ...staff, validate(v.pageList), c.listPages);
router.get('/pages/:id', ...staff, validate(v.idOnly), c.getPage);
router.post('/pages', ...staff, validate(v.pageCreate), c.createPage);
router.patch('/pages/:id', ...staff, validate(v.pageUpdate), c.updatePage);
router.delete('/pages/:id', ...staff, validate(v.idOnly), c.removePage);

// Media library
const mediaStaff = [authenticate, can('media:manage')];
router.get('/media', ...mediaStaff, validate(v.mediaList), c.listMedia);
router.get('/media/categories', ...mediaStaff, c.mediaCategories);
router.get('/media/folders', ...mediaStaff, c.mediaFolders);
router.post('/media', ...mediaStaff, upload, validate(v.mediaMeta), c.uploadMedia);
router.put('/media/:id/file', ...mediaStaff, upload, validate(v.idOnly), c.replaceMedia);
router.patch('/media/:id', ...mediaStaff, validate(v.mediaUpdate), c.updateMedia);
router.delete('/media/:id', ...mediaStaff, validate(v.mediaDelete), c.removeMedia);

module.exports = router;
