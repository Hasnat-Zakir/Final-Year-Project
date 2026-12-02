import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { FiMenu, FiX } from 'react-icons/fi'
import { useSettings } from '../../context/SettingsContext'
import { homeFor, useAuth } from '../../context/AuthContext'

export default function Navbar() {
  const { settings } = useSettings()
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const account = user
    ? <><Link to={homeFor(user)} className="text-sm font-medium text-secondary">{user.name}</Link><button onClick={logout} className="text-left text-sm">Log out</button></>
    : <Link to="/login" className="text-sm font-medium text-secondary">Login</Link>
  const links = [...(settings.nav || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).filter((l) => l.visible !== false)

  return (
    <header className="sticky top-0 z-30 border-b border-sand bg-cream/95 backdrop-blur">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:bg-white focus:p-2">Skip to content</a>
      <div className="container-page flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-2 font-serif text-lg text-primary">
          {settings.logo && <img src={settings.logo} alt="" className="h-8 w-8 object-contain" />}
          {settings.siteName}
        </Link>
        <nav className="hidden gap-6 md:flex" aria-label="Main">
          {links.map((l) => (
            <NavLink key={l.path} to={l.path} className={({ isActive }) => `text-sm transition-colors hover:text-primary ${isActive ? 'font-semibold text-primary' : ''}`}>{l.label}</NavLink>
          ))}
          {account}
        </nav>
        <button className="md:hidden" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <FiX size={22} /> : <FiMenu size={22} />}
        </button>
      </div>
      {open && (
        <nav className="container-page flex flex-col gap-3 pb-4 md:hidden" aria-label="Mobile">
          {links.map((l) => <NavLink key={l.path} to={l.path} onClick={() => setOpen(false)} className="text-sm">{l.label}</NavLink>)}
          {account}
        </nav>
      )}
    </header>
  )
}
