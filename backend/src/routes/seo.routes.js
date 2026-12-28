const router = require('express').Router();
const seo = require('../services/seoService');
const asyncHandler = require('../utils/asyncHandler');

// Public SEO data for one page path: used by the front end (server-side render function and client-side head updates).
router.get('/seo/page', asyncHandler(async (req, res) => {
  const data = await seo.resolve(req.query.path);
  res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  res.json({ success: true, data });
}));

router.get('/seo/sitemap', asyncHandler(async (req, res) => {
  res.type('application/xml').set('Cache-Control', 'public, max-age=600').send(await seo.sitemapXml());
}));

module.exports = router;
