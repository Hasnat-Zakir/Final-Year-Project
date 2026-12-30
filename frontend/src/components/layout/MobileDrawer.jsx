import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { LuHouse, LuCompass, LuLandmark, LuMap, LuBedDouble, LuLuggage, LuUsers, LuFileText, LuX } from 'react-icons/lu'
import { homeFor, useAuth } from '../../context/AuthContext'
import { useSettings } from '../../context/SettingsContext'
import useFetch from '../../hooks/useFetch'

const MAIN = [
  { to: '/', label: 'Home', Icon: LuHouse, end: true },
  { to: '/explore', label: 'Explore', Icon: LuCompass },
  { to: '/culture', label: 'Culture', Icon: LuLandmark },
  { to: '/map', label: 'Map', Icon: LuMap },
]
const TRAVEL = [
  { to: '/stay', label: 'Stay', Icon: LuBedDouble },
  { to: '/packages', label: 'Tours', Icon: LuLuggage },
  { to: '/agencies', label: 'Agencies', Icon: LuUsers },
  { to: '/blog', label: 'Blog', Icon: LuFileText },
]
const FOCUSABLE = 'a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])'

function Scenery() {
  return (
    <svg className="absolute inset-x-0 bottom-0 h-full w-full" viewBox="0 0 324 148" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <g transform="translate(0 24)">
      <circle cx="216" cy="62" r="14" fill="#F2B33D" />
      <path d="M0 148V104L52 66l34 30 40-52 46 62 36-26 60 44 56-36v60z" fill="#2C4568" />
      <path d="M0 148V122l44-30 30 22 52-58 52 66 34-24 42 34 70-26v40z" fill="#3D5C85" />
      <path d="M126 56l-17 22 9-4 8 7 6-6 8 5z" fill="#fff" />
      </g>
    </svg>
  )
}

// The same photos as the home page banner, fading from one to the next. Falls back to the drawn mountains if there are none.
function DrawerPhotos() {
  const { data } = useFetch('/homepage-sections')
  const images = [...new Set((data || []).flatMap((s) => s.config?.images || []))].slice(0, 8)
  const [i, setI] = useState(0)
  useEffect(() => {
    if (images.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const t = setInterval(() => setI((n) => (n + 1) % images.length), 4000)
    return () => clearInterval(t)
  }, [images.length])
  if (!images.length) return <Scenery />
  // The whole photo is shown (nothing cropped); a blurred copy of it fills any space left at the sides.
  return images.map((src, n) => (
    <div key={src} className={`absolute inset-0 transition-opacity duration-[1600ms] ${n === i ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true">
      <img src={src} alt="" loading={n === 0 ? 'eager' : 'lazy'} className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl" />
      <img src={src} alt="" loading={n === 0 ? 'eager' : 'lazy'} className="absolute inset-0 h-full w-full object-contain" />
    </div>
  ))
}

// Right-hand slide-in menu for phones. Rendered in a portal so the sticky header's blur cannot clip it.
export default function MobileDrawer({ open, onClose, returnFocusTo }) {
  const { user, logout } = useAuth()
  const { settings } = useSettings()
  const { pathname } = useLocation()
  const panel = useRef(null)
  const closeBtn = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.body.dataset.drawer = 'open' // hides the floating WhatsApp / FAQ buttons (see index.css)
    closeBtn.current?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return }
      if (e.key !== 'Tab' || !panel.current) return
      const items = [...panel.current.querySelectorAll(FOCUSABLE)]
      if (!items.length) return
      const first = items[0]; const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      else if (!panel.current.contains(document.activeElement)) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    const back = returnFocusTo?.current
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      delete document.body.dataset.drawer
      back?.focus()
    }
  }, [open, onClose, returnFocusTo])

  if (!open) return null
  const inTravel = (to) => pathname === to || pathname.startsWith(to + '/')

  return createPortal(
    <div className="fixed inset-0 z-[60] lg:hidden">
      <div className="drawer-fade absolute inset-0 bg-[rgba(5,10,20,0.6)]" onClick={onClose} aria-hidden="true" />
      <aside ref={panel} role="dialog" aria-modal="true" aria-label="Menu"
        className="drawer-in absolute right-0 top-0 flex h-[100dvh] w-[324px] max-w-[85vw] flex-col overflow-hidden rounded-l-[28px] bg-[#FFFDF9] text-[#14243A] shadow-2xl">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="shrink-0">
            <div className="flex h-[72px] items-center justify-between bg-white px-4">
              <Link to="/" onClick={onClose} aria-label="Home" className="flex min-w-0 items-center gap-2.5">
                <img src={settings.logo || '/logo.png'} alt="GB Tourism, Gilgit-Baltistan" className="h-14 w-auto shrink-0 object-contain" />
                <span className="min-w-0">
                  <span className="block font-serif text-[17px] font-bold leading-tight text-[#14243A]">Gilgit-Baltistan</span>
                  <span className="block font-serif text-[15px] italic leading-tight text-[#B7791F]">Tourism &amp; Culture</span>
                </span>
              </Link>
              <button ref={closeBtn} type="button" onClick={onClose} aria-label="Close menu"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F1ECE1] text-[#14243A] transition hover:bg-[#E6DFCF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2B33D]">
                <LuX size={22} />
              </button>
            </div>
            <div className="relative h-[190px] overflow-hidden bg-[#14243A]">
              <DrawerPhotos />
            </div>
          </div>

          <nav aria-label="Mobile" className="px-4 pb-4 pt-4">
            <ul className="space-y-1">
              {MAIN.map(({ to, label, Icon, end }) => (
                <li key={to}>
                  <NavLink to={to} end={end} onClick={onClose}
                    className={({ isActive }) => `flex h-12 items-center gap-3 rounded-[14px] px-2 text-[15px] font-semibold transition ${isActive ? 'bg-[#FDF0D3]' : 'hover:bg-[#F1ECE1]/60'}`}>
                    {({ isActive }) => (<>
                      <span className={`flex h-[34px] w-[34px] items-center justify-center rounded-[10px] ${isActive ? 'bg-[#F2B33D]' : 'bg-[#F1ECE1]'}`}><Icon size={18} strokeWidth={1.9} /></span>
                      {label}
                    </>)}
                  </NavLink>
                </li>
              ))}
            </ul>

            <p className="mb-2 mt-5 px-2 text-[11px] font-bold uppercase tracking-[.14em] text-[#94520A]">Travel</p>
            <ul className="grid grid-cols-2 gap-2">
              {TRAVEL.map(({ to, label, Icon }) => (
                <li key={to}>
                  <Link to={to} onClick={onClose} aria-current={inTravel(to) ? 'page' : undefined}
                    className={`flex h-[76px] flex-col items-center justify-center gap-1.5 rounded-[18px] border border-[#EADFCB] text-sm font-semibold transition ${inTravel(to) ? 'bg-[#FDF0D3]' : 'bg-white hover:bg-[#FDF0D3]/50'}`}>
                    <Icon size={22} strokeWidth={1.8} className="text-[#94520A]" />{label}
                  </Link>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex gap-1 text-sm text-[#475569]">
              <Link to="/p/about-us" onClick={onClose} className="rounded-[14px] px-2 py-2 hover:bg-[#F1ECE1]/60">About us</Link>
              <Link to="/faq" onClick={onClose} className="rounded-[14px] px-2 py-2 hover:bg-[#F1ECE1]/60">FAQ</Link>
            </div>
          </nav>
        </div>

        <div className="shrink-0 border-t border-[#EADFCB] bg-[#FFFDF9] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          {user ? (
            <div className="flex items-center gap-3">
              <Link to={homeFor(user)} onClick={onClose} className="flex min-w-0 flex-1 items-center gap-3" aria-label="My account">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#14243A] font-bold text-[#F2B33D]">{(user.name || '?').trim().charAt(0).toUpperCase()}</span>
                <span className="truncate text-sm font-semibold">{user.name}</span>
              </Link>
              <button type="button" onClick={() => { onClose(); logout() }} className="shrink-0 rounded-lg px-2 py-2 text-sm font-semibold text-[#94520A]">Log out</button>
            </div>
          ) : (
            <div className="flex items-center gap-4 px-1">
              <Link to="/login" onClick={onClose} className="text-sm font-semibold">Login</Link>
              <Link to="/register" onClick={onClose} className="text-sm font-semibold text-[#94520A]">Register</Link>
            </div>
          )}
          <Link to="/plan-trip" onClick={onClose} className="mt-3 flex h-[52px] w-full items-center justify-center rounded-2xl bg-[#F2B33D] text-[15px] font-bold text-[#0F1B2D] transition hover:brightness-105">Plan my trip →</Link>
        </div>
      </aside>
    </div>,
    document.body,
  )
}
