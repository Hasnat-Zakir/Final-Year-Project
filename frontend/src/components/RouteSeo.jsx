import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import client from '../api/client'

// Keeps <title>, description, canonical, Open Graph, robots and JSON-LD in step with the current page while
// visitors navigate. The same data (GET /seo/page) is what the server-side render function writes into the HTML.
function upsert(selector, create, set) {
  let el = document.head.querySelector(selector)
  if (!el) { el = create(); document.head.appendChild(el) }
  set(el)
}
const meta = (attr, key, content) => upsert(`meta[${attr}="${key}"]`, () => { const m = document.createElement('meta'); m.setAttribute(attr, key); return m }, (m) => { m.content = content || '' })

export function applySeo(s) {
  if (!s) return
  document.title = s.title
  meta('name', 'description', s.description)
  meta('name', 'robots', s.indexable ? 'index,follow' : 'noindex,nofollow')
  meta('property', 'og:title', s.title)
  meta('property', 'og:description', s.description)
  meta('property', 'og:type', s.jsonLd?.some((j) => j['@type'] === 'Article') ? 'article' : 'website')
  meta('property', 'og:site_name', s.siteName)
  meta('property', 'og:url', s.canonical)
  meta('property', 'og:image', s.image)
  meta('name', 'twitter:card', s.image ? 'summary_large_image' : 'summary')
  meta('name', 'twitter:title', s.title)
  meta('name', 'twitter:description', s.description)
  meta('name', 'twitter:image', s.image)
  const canon = document.head.querySelector('link[rel="canonical"]')
  if (s.canonical) upsert('link[rel="canonical"]', () => { const l = document.createElement('link'); l.rel = 'canonical'; return l }, (l) => { l.href = s.canonical })
  else if (canon) canon.remove()
  document.head.querySelectorAll('script[data-seo-ld]').forEach((n) => n.remove())
  for (const j of s.jsonLd || []) {
    const sc = document.createElement('script')
    sc.type = 'application/ld+json'; sc.dataset.seoLd = '1'
    sc.textContent = JSON.stringify(j).replace(/</g, '\\u003c')
    document.head.appendChild(sc)
  }
}

const PRIVATE = /^\/(admin|dashboard|agency|hotel)(\/|$)/

export default function RouteSeo() {
  const { pathname } = useLocation()
  useEffect(() => {
    let live = true
    if (PRIVATE.test(pathname)) { // never indexed; no request needed
      document.title = 'Account | Gilgit-Baltistan Tourism'
      meta('name', 'robots', 'noindex,nofollow')
      return undefined
    }
    client.get('/seo/page', { params: { path: pathname } }).then((r) => { if (live) applySeo(r.data) }).catch(() => {})
    return () => { live = false }
  }, [pathname])
  return null
}
