// Serves /sitemap.xml: generated from the database by the backend so it always lists the current public pages.
export default async function handler(req, res) {
  const api = (process.env.API_URL || process.env.VITE_API_URL || '').replace(/\/+$/, '')
  try {
    const r = await fetch(`${api}/api/v1/seo/sitemap`, { signal: AbortSignal.timeout(9000) })
    if (!r.ok) throw new Error(String(r.status))
    res.setHeader('Content-Type', 'application/xml; charset=utf-8')
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600')
    res.statusCode = 200
    res.end(await r.text())
  } catch {
    res.statusCode = 503
    res.setHeader('Retry-After', '60')
    res.end('Sitemap temporarily unavailable')
  }
}
