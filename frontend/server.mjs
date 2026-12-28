// Production server for hosts without Vercel functions (for example a Render Web Service).
// Serves the built app from dist/ and server-side renders the SEO parts of every page, exactly like api/render.js:
// real 404 status for missing pages, noindex for private areas, sitemap.xml and robots.txt.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { join, extname, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inject } from './api/render.js'

const DIST = fileURLToPath(new URL('./dist', import.meta.url))
const PORT = Number(process.env.PORT) || 4173
const api = () => (process.env.API_URL || process.env.VITE_API_URL || '').replace(/\/+$/, '')
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.json': 'application/json', '.geojson': 'application/json', '.txt': 'text/plain', '.woff2': 'font/woff2', '.map': 'application/json' }
const SECURITY = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin' }
const PRIVATE = /^\/(admin|dashboard|agency|hotel|login|register|forgot-password|reset-password)(\/|$)/

let shell = ''
const getShell = async () => shell || (shell = await readFile(join(DIST, 'index.html'), 'utf8'))

async function serveFile(res, file, immutable) {
  const body = await readFile(file)
  res.writeHead(200, { ...SECURITY, 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=3600' })
  res.end(body)
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x')
    const path = decodeURIComponent(url.pathname)
    if (path === '/health') { res.writeHead(200); return res.end('ok') }

    if (path === '/sitemap.xml') {
      try {
        const r = await fetch(`${api()}/api/v1/seo/sitemap`, { signal: AbortSignal.timeout(9000) })
        if (!r.ok) throw new Error(String(r.status))
        res.writeHead(200, { ...SECURITY, 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=600' })
        return res.end(await r.text())
      } catch { res.writeHead(503, { 'Retry-After': '60' }); return res.end('Sitemap temporarily unavailable') }
    }

    // Real files in dist (assets, robots.txt, favicon, data) are served as they are.
    const file = normalize(join(DIST, path))
    if (path !== '/' && file.startsWith(DIST) && !file.endsWith('index.html')) {
      const s = await stat(file).catch(() => null)
      if (s?.isFile()) return serveFile(res, file, path.startsWith('/assets/'))
    }
    if (/\.[a-z0-9]{2,5}$/i.test(path) && path !== '/') { res.writeHead(404, SECURITY); return res.end('Not found') } // missing asset: never answer with HTML

    const html = await getShell()
    let seo = null
    try {
      const r = await fetch(`${api()}/api/v1/seo/page?path=${encodeURIComponent(path)}`, { signal: AbortSignal.timeout(9000) })
      if (r.ok) seo = (await r.json()).data
    } catch { /* backend asleep: serve the plain app shell */ }
    const headers = { ...SECURITY, 'Content-Type': 'text/html; charset=utf-8' }
    if (!seo) { res.writeHead(200, { ...headers, 'Cache-Control': 'no-store' }); return res.end(html) }
    if (!seo.indexable || PRIVATE.test(path)) headers['X-Robots-Tag'] = 'noindex, nofollow'
    headers['Cache-Control'] = seo.status === 200 ? 'public, max-age=0, must-revalidate' : 'no-cache'
    res.writeHead(seo.status || 200, headers)
    res.end(inject(html, seo))
  } catch (e) {
    console.error(e)
    res.writeHead(500); res.end('Server error')
  }
}).listen(PORT, () => console.log(`Frontend listening on ${PORT}`))
