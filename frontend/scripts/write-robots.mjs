// Writes public/robots.txt with the full sitemap URL. Run automatically before `vite build`.
// Set VITE_SITE_URL (for example https://gb-tourism.vercel.app) in the Vercel project settings.
import { writeFileSync } from 'node:fs'
const raw = process.env.VITE_SITE_URL || process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')
const site = raw.replace(/\/+$/, '')
const lines = ['User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /dashboard', 'Disallow: /agency', 'Disallow: /hotel', 'Disallow: /login', 'Disallow: /register', '']
if (site) lines.push(`Sitemap: ${site}/sitemap.xml`, '')
else console.warn('[robots] VITE_SITE_URL is not set: robots.txt was written without a Sitemap line. Set it for production.')
writeFileSync(new URL('../public/robots.txt', import.meta.url), lines.join('\n'))
console.log(`[robots] public/robots.txt written${site ? ` (Sitemap: ${site}/sitemap.xml)` : ''}`)
