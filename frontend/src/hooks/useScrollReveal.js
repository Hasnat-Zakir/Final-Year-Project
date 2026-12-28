import { useLayoutEffect } from 'react'

// Fades cards and section headings up as they scroll into view.
// Safe by design: elements are only hidden by JavaScript (class "rv"), every element is force-shown after a few
// seconds, and nothing is hidden at all for visitors who prefer reduced motion or browsers without IntersectionObserver.
const SELECTOR = '.card, [data-reveal], h2'
const SKIP = '.leaflet-container, [data-no-reveal]'
const FAILSAFE_MS = 3500

export default function useScrollReveal(rootSelector, enabled = true) {
  useLayoutEffect(() => {
    const root = document.querySelector(rootSelector)
    if (!enabled || !root || !('IntersectionObserver' in window) || !('MutationObserver' in window)) return undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined

    const seen = new WeakSet()
    const timers = new Set()
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn() }, ms); timers.add(t) }

    const show = (el, delay = 0) => {
      if (!el.classList.contains('rv')) return
      el.style.setProperty('--rv-delay', `${delay}ms`)
      el.classList.add('rv-in')
      later(() => { el.classList.remove('rv', 'rv-in'); el.style.removeProperty('--rv-delay') }, 900 + delay) // hand control back to hover styles
    }

    const io = new IntersectionObserver((entries) => {
      let n = 0
      for (const e of entries) {
        if (!e.isIntersecting) continue
        io.unobserve(e.target)
        show(e.target, Math.min(n++, 6) * 70)
      }
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' })

    const scan = () => {
      try {
        root.querySelectorAll(SELECTOR).forEach((el) => {
          if (seen.has(el)) return
          seen.add(el)
          const parent = el.parentElement
          // One animation per block: skip headings inside a revealed block, cards inside cards, and map/opt-out areas.
          if (el.closest(SKIP) || (el.tagName === 'H2' && parent?.closest('[data-reveal], .card')) || (el.classList.contains('card') && parent?.closest('.card'))) return
          el.classList.add('rv')
          io.observe(el)
          later(() => { io.unobserve(el); show(el) }, FAILSAFE_MS)
        })
      } catch { /* never let a reveal problem hide or break the page */ }
    }

    let queued = false
    const mo = new MutationObserver(() => {
      if (queued) return
      queued = true
      queueMicrotask(() => { queued = false; scan() }) // runs before the next paint, so new cards never flash visible first
    })
    mo.observe(root, { childList: true, subtree: true })
    scan()
    return () => {
      mo.disconnect(); io.disconnect(); timers.forEach(clearTimeout)
      root.querySelectorAll('.rv').forEach((el) => el.classList.remove('rv', 'rv-in'))
    }
  }, [rootSelector, enabled])
}
