import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

// A single-page app keeps the old scroll position when the page changes. This puts every newly opened page at its top
// (or at the #section the link points to). Back/forward keeps the browser's own behaviour, and changing only the
// query (filters, page numbers) does not jump either.
export default function ScrollToTop() {
  const { pathname, hash } = useLocation()
  const type = useNavigationType()
  useEffect(() => {
    if (type === 'POP') return
    if (hash) {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)))
      if (el) { el.scrollIntoView(); return }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname, hash, type])
  return null
}
