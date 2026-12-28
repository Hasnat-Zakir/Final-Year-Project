const express = require('express');
const env = require('./config/env');
const morgan = require('morgan');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const { applySecurity, apiLimiter } = require('./middlewares/security');
const { notFound, errorHandler } = require('./middlewares/errorHandler');
const routes = require('./routes');
const { uploadDir } = require('./storage');

const app = express();
app.disable('x-powered-by');
if (env.trustProxy) app.set('trust proxy', env.trustProxy);
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
applySecurity(app);
app.use('/uploads', express.static(uploadDir, { maxAge: '7d', index: false }));
// Crawler files are also served straight from the API (the front end host normally serves them itself).
const seoSvc = require('./services/seoService');
app.get('/robots.txt', (req, res) => res.type('text/plain').send(seoSvc.robotsTxt()));
app.get('/sitemap.xml', require('./utils/asyncHandler')(async (req, res) => res.type('application/xml').send(await seoSvc.sitemapXml())));
app.use('/api/v1/docs', require('./routes/docs.routes')(routes)); // public API reference generated from the router
app.use('/api/v1', apiLimiter, routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
