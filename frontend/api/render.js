// Vercel serverless function: server-side renders the SEO parts of every public page.
// It fetches the page's SEO data from the backend (GET /api/v1/seo/page), writes <title>, description, canonical,
// Open Graph, robots, JSON-LD and a crawler-readable <h1> + content into the built index.html, and returns the real
// HTTP status (404 for pages that do not exist). React then takes over in the browser as usual.
const API = () => (process.env.API_URL || process.env.VITE_API_URL || '').replace(/\/+$/, '')

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const ld = (o) => `<script type="application/ld+json" data-seo-ld="1">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`

let shellCache = { html: '', at: 0 }
async function shell(origin) {
  if (shellCache.html && Date.now() - shellCache.at < 60_000) return shellCache.html
  const r = await fetch(`${origin}/index.html`, { headers: { 'x-seo-shell': '1' } })
  if (!r.ok) throw new Error(`shell ${r.status}`)
  shellCache = { html: await r.text(), at: Date.now() }
  return shellCache.html
}

export function inject(html, s) {
  const meta = (a, k, v) => (v ? `<meta ${a}="${k}" content="${esc(v)}" />` : '')
  const head = [
    `<title>${esc(s.title)}</title>`,
    meta('name', 'description', s.description),
    meta('name', 'robots', s.indexable ? 'index,follow' : 'noindex,nofollow'),
    s.canonical ? `<link rel="canonical" href="${esc(s.canonical)}" />` : '',
    meta('property', 'og:title', s.title), meta('property', 'og:description', s.description),
    meta('property', 'og:type', s.jsonLd?.some((j) => j['@type'] === 'Article') ? 'article' : 'website'),
    meta('property', 'og:site_name', s.siteName), meta('property', 'og:url', s.canonical), meta('property', 'og:image', s.image),
    meta('name', 'twitter:card', s.image ? 'summary_large_image' : 'summary'),
    meta('name', 'twitter:title', s.title), meta('name', 'twitter:description', s.description), meta('name', 'twitter:image', s.image),
    ...(s.jsonLd || []).map(ld),
  ].filter(Boolean).join('\n    ')
  const links = (s.links || []).length ? `<nav aria-label="Pages"><ul>${s.links.map(([p, l]) => `<li><a href="${esc(p)}">${esc(l)}</a></li>`).join('')}</ul></nav>` : ''
  const body = `<main data-prerender="1"><h1>${esc(s.h1)}</h1>${s.description ? `<p>${esc(s.description)}</p>` : ''}${s.bodyHtml || ''}${links}</main>`
  return html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name="description"[^>]*>/i, '')
    .replace('</head>', `    ${head}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`)
}

export default async function handler(req, res) {
  const path = new URL(req.url, 'http://x').searchParams.get('path') || '/'
  const proto = req.headers['x-forwarded-proto'] || 'https'
  const origin = `${proto}://${req.headers['x-forwarded-host'] || req.headers.host}`
  let html
  try { html = await shell(origin) } catch { res.statusCode = 502; return res.end('Site is starting, please retry.') }
  let seo = null
  try {
    const r = await fetch(`${API()}/api/v1/seo/page?path=${encodeURIComponent(path)}`, { signal: AbortSignal.timeout(9000) })
    if (r.ok) seo = (await r.json()).data
  } catch { /* the backend may be waking up: serve the plain app shell instead of failing */ }
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  if (!seo) { res.setHeader('Cache-Control', 'no-store'); res.statusCode = 200; return res.end(html) }
  if (!seo.indexable) res.setHeader('X-Robots-Tag', 'noindex, nofollow')
  res.setHeader('Cache-Control', seo.status === 200 ? 'public, s-maxage=300, stale-while-revalidate=600' : 'public, s-maxage=60')
  res.statusCode = seo.status || 200
  res.end(inject(html, seo))
}
