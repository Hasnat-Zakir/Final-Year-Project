const router = require('express').Router();
const fs = require('fs');
const path = require('path');
const { build } = require('../utils/apiDocs');

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>API reference</title>
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:900px;margin:2rem auto;padding:0 1rem;color:#1f2937}code{background:#f3f4f6;padding:1px 4px;border-radius:4px}
details{border:1px solid #e5e7eb;border-radius:8px;margin:6px 0;padding:6px 10px}summary{cursor:pointer}.m{display:inline-block;min-width:3.6rem;text-align:center;border-radius:4px;color:#fff;padding:0 4px;font-size:12px}
.get{background:#2563eb}.post{background:#16a34a}.patch{background:#d97706}.put{background:#7c3aed}.delete{background:#dc2626}.lock{font-size:11px;color:#6b7280;border:1px solid #d1d5db;border-radius:4px;padding:0 4px}h2{text-transform:capitalize;margin-top:2rem}small{color:#6b7280}</style></head>
<body><div id="root">Loading…</div><script src="viewer.js"></script></body></html>`;

// Mounted from app.js with the real API router so the spec reflects the actual routes.
module.exports = (apiRouter) => {
  let spec;
  router.get('/openapi.json', (req, res) => { spec ||= build(apiRouter); res.json(spec); });
  router.get('/viewer.js', (req, res) => res.type('js').send(fs.readFileSync(path.join(__dirname, '../docs/viewer.js'), 'utf8')));
  router.get('/', (req, res) => res.type('html').send(PAGE));
  return router;
};
