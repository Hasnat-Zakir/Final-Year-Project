import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { FiMenu, FiX, FiUser, FiChevronDown, FiHome, FiCompass, FiBriefcase, FiBookOpen, FiLink } from 'react-icons/fi'
import { useSettings } from '../../context/SettingsContext'
import { homeFor, useAuth } from '../../context/AuthContext'

// Short descriptions for the dropdown; unknown paths just show their label.
const HINTS = {
  '/stay': [FiHome, 'Hotels, guesthouses and resorts'],
  '/packages': [FiCompass, 'Tour packages from verified agencies'],
  '/agencies': [FiBriefcase, 'Local travel agencies and operators'],
  '/blog': [FiBookOpen, 'Travel stories, guides and tips'],
}

// Turns the flat menu into entries: plain links, or one dropdown per group (placed where its first item was).
function buildMenu(links) {
  const out = []; const seen = {}
  for (const l of links) {
    const g = (l.group || '').trim()
    if (!g) { out.push({ link: l }); continue }
    if (!seen[g]) { seen[g] = { group: g, items: [] }; out.push(seen[g]) }
    seen[g].items.push(l)
  }
  return out
}

function Dropdown({ entry, tone, pathname }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return undefined
    const away = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', away); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc) }
  }, [open])
  const active = entry.items.some((l) => pathname.startsWith(l.path))
  return (
    <div ref={ref} className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(true)}
        className={`relative flex items-center gap-1 text-sm font-medium transition-colors ${tone} ${active ? 'after:absolute after:-bottom-1.5 after:left-0 after:h-0.5 after:w-full after:rounded after:bg-accent' : ''}`}>
        {entry.group} <FiChevronDown className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute left-1/2 top-full z-40 w-80 -translate-x-1/2 pt-4">
          <div className="overflow-hidden rounded-2xl border border-sand bg-white p-2 shadow-2xl shadow-navy/10">
            {entry.items.map((l) => {
              const [Icon, hint] = HINTS[l.path] || [FiLink, '']
              return (
                <NavLink key={l.path} to={l.path} className={({ isActive }) => `flex items-start gap-3 rounded-xl p-3 transition hover:bg-mist ${isActive ? 'bg-mist' : ''}`}>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-amber-700"><Icon size={18} /></span>
                  <span><span className="block text-sm font-semibold text-primary">{l.label}</span>{hint && <span className="block text-xs text-ink/60">{hint}</span>}</span>
                </NavLink>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export default function Navbar() {
  const { settings } = useSettings()
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40)
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => setOpen(false), [pathname])

  // On the homepage the bar floats over the hero photo until the visitor scrolls.
  const overlay = pathname === '/' && !scrolled && !open
  const links = [...(settings.nav || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).filter((l) => l.visible !== false)
  const menu = buildMenu(links)
  const tone = overlay ? 'text-white/90 hover:text-white' : 'text-ink/80 hover:text-primary'
  const cta = <Link to="/plan-trip" className="rounded-full bg-accent px-5 py-2 text-sm font-semibold text-navy shadow-md shadow-accent/30 transition hover:brightness-105">Plan my trip</Link>
  const account = user
    ? <span className="flex items-center gap-3"><Link to={homeFor(user)} className={`flex items-center gap-1.5 text-sm font-medium ${tone}`}><FiUser />{user.name.split(' ')[0]}</Link>
        <button onClick={logout} className={`text-sm ${tone}`}>Log out</button></span>
    : <Link to="/login" className={`flex items-center gap-1.5 text-sm font-medium ${tone}`}><FiUser />Login</Link>

  return (
    <header className={`${pathname === '/' ? 'fixed' : 'sticky'} inset-x-0 top-0 z-30 transition-all duration-300 ${overlay ? 'bg-gradient-to-b from-navy/60 to-transparent' : 'border-b border-sand/70 bg-white/90 shadow-sm backdrop-blur-md'}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:bg-white focus:p-2">Skip to content</a>
      <div className="container-page flex h-[72px] items-center justify-between gap-6">
        <Link to="/" className={`flex shrink-0 items-center gap-2.5 font-serif text-lg font-semibold leading-tight ${overlay ? 'text-white' : 'text-primary'}`}>
          {settings.logo && <img src={settings.logo} alt="" className="h-10 w-10 rounded-full object-contain" />}
          <span className="max-w-[14rem]">{settings.siteName}</span>
        </Link>
        <nav className="hidden items-center gap-5 lg:flex" aria-label="Main">
          {menu.map((m) => m.group ? <Dropdown key={'g-' + m.group} entry={m} tone={tone} pathname={pathname} /> : (
            <NavLink key={m.link.path} to={m.link.path} end={m.link.path === '/'}
              className={({ isActive }) => `relative text-sm font-medium transition-colors ${tone} ${isActive ? 'after:absolute after:-bottom-1.5 after:left-0 after:h-0.5 after:w-full after:rounded after:bg-accent' : ''}`}>{m.link.label}</NavLink>
          ))}
        </nav>
        <div className="hidden items-center gap-4 lg:flex">{account}{cta}</div>
        <button className={`lg:hidden ${overlay ? 'text-white' : 'text-ink'}`} aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <FiX size={24} /> : <FiMenu size={24} />}
        </button>
      </div>
      {open && (
        <nav className="container-page flex flex-col gap-1 pb-5 lg:hidden" aria-label="Mobile">
          {menu.map((m) => m.group ? (
            <div key={'g-' + m.group} className="py-1">
              <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-700">{m.group}</p>
              {m.items.map((l) => <NavLink key={l.path} to={l.path} className={({ isActive }) => `block rounded-lg py-2 pl-6 pr-3 text-sm ${isActive ? 'bg-mist font-semibold text-primary' : ''}`}>{l.label}</NavLink>)}
            </div>
          ) : <NavLink key={m.link.path} to={m.link.path} end={m.link.path === '/'} className={({ isActive }) => `rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-mist font-semibold text-primary' : ''}`}>{m.link.label}</NavLink>)}
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-sand px-3 pt-4">{account}{cta}</div>
        </nav>
      )}
    </header>
  )
}
