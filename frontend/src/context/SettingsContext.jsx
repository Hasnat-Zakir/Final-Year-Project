import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import client from '../api/client'

// Neutral fallback used only until /settings/public responds (the CMS owns the real values).
const FALLBACK = { siteName: 'Gilgit-Baltistan Tourism & Culture', slogan: '', logo: '', nav: [], footer: {}, colors: {}, contact: {}, social: {}, seo: {} }
const SettingsCtx = createContext({ settings: FALLBACK, loading: true, reload: () => {} })
export const useSettings = () => useContext(SettingsCtx)

const hexToRgb = (hex) => {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '')
  return m ? `${parseInt(m[1], 16)} ${parseInt(m[2], 16)} ${parseInt(m[3], 16)}` : null
}

function setMeta(name, content) {
  if (!content) return
  let el = document.head.querySelector(`meta[name="${name}"]`)
  if (!el) { el = document.createElement('meta'); el.name = name; document.head.appendChild(el) }
  el.content = content
}

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(FALLBACK)
  const [loading, setLoading] = useState(true)

  const reload = useCallback(() => client.get('/settings/public')
    .then((r) => setSettings({ ...FALLBACK, ...r.data }))
    .catch(() => {})
    .finally(() => setLoading(false)), [])

  useEffect(() => { reload() }, [reload])

  // Apply branding: colours, title, description, favicon.
  useEffect(() => {
    const root = document.documentElement.style
    for (const [k, v] of Object.entries({ primary: '--color-primary', secondary: '--color-secondary' })) {
      const rgb = hexToRgb(settings.colors?.[k]); if (rgb) root.setProperty(v, rgb)
    }
    document.title = settings.seo?.title || settings.siteName
    setMeta('description', settings.seo?.description || settings.description)
    setMeta('keywords', settings.seo?.keywords)
    if (settings.favicon) {
      let link = document.head.querySelector('link[rel="icon"]')
      if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link) }
      link.href = settings.favicon
    }
  }, [settings])

  return <SettingsCtx.Provider value={{ settings, loading, reload }}>{children}</SettingsCtx.Provider>
}
