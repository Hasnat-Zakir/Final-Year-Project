import { Link, useLocation } from 'react-router-dom'
import ContactWidget from '../engage/ContactWidget'
import { FaFacebook, FaInstagram, FaTwitter, FaYoutube, FaWhatsapp } from 'react-icons/fa'
import { FiMail, FiPhone, FiMapPin, FiHelpCircle } from 'react-icons/fi'
import { useSettings } from '../../context/SettingsContext'

const waLink = (v) => `https://wa.me/${String(v).replace(/\D/g, '')}`
const SOCIAL = [
  ['facebook', FaFacebook, (v) => v], ['instagram', FaInstagram, (v) => v], ['twitter', FaTwitter, (v) => v],
  ['youtube', FaYoutube, (v) => v], ['whatsapp', FaWhatsapp, waLink],
]

export default function Footer() {
  const { settings: s } = useSettings()
  const { pathname } = useLocation()
  const year = new Date().getFullYear()
  // Every social icon, and the floating WhatsApp button, only appears when its link is filled in (Admin -> Website settings).
  const social = SOCIAL.filter(([k]) => s.social?.[k])
  const explore = [...(s.nav || [])].filter((l) => l.visible !== false && l.path !== '/').sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).slice(0, 7)
  const c = s.contact || {}
  const hasContact = c.email || c.phones?.length || c.address
  const head = 'mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-accent'

  return (
    <>
      <footer className="mt-20 bg-navy text-sm text-white/70">
        <div className="container-page grid gap-10 py-16 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <p className="font-serif text-2xl text-white">{s.siteName}</p>
            {(s.description || s.slogan) && <p className="mt-3 max-w-md leading-relaxed">{s.description || s.slogan}</p>}
            {social.length > 0 && (
              <div className="mt-6 flex gap-3">
                {social.map(([k, Icon, href]) => (
                  <a key={k} href={href(s.social[k])} target="_blank" rel="noopener noreferrer" aria-label={k}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-accent hover:text-navy"><Icon size={18} /></a>
                ))}
              </div>
            )}
          </div>
          <div>
            <p className={head}>Explore</p>
            <ul className="space-y-2">{explore.map((l) => <li key={l.path}><Link to={l.path} className="transition hover:text-white">{l.label}</Link></li>)}</ul>
          </div>
          <div>
            {hasContact && <>
              <p className={head}>Contact</p>
              <ul className="mb-6 space-y-2">
                {c.email && <li><a href={`mailto:${c.email}`} className="flex items-center gap-2 hover:text-white"><FiMail className="text-accent" />{c.email}</a></li>}
                {c.phones?.map((p) => <li key={p}><a href={`tel:${p}`} className="flex items-center gap-2 hover:text-white"><FiPhone className="text-accent" />{p}</a></li>)}
                {c.address && <li className="flex items-start gap-2"><FiMapPin className="mt-0.5 shrink-0 text-accent" />{c.address}</li>}
              </ul>
            </>}
            {s.footer?.links?.length > 0 && <>
              <p className={head}>Information</p>
              <ul className="space-y-2">{s.footer.links.map((l) => <li key={l.path}><Link to={l.path} className="hover:text-white">{l.label}</Link></li>)}</ul>
            </>}
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="container-page flex flex-col justify-between gap-1 py-5 text-xs text-white/50 sm:flex-row">
            <p>{s.footer?.text || `© ${year} ${s.siteName}`}</p>
            <p>Map data © OpenStreetMap contributors</p>
          </div>
        </div>
      </footer>
      {/* Floating round buttons, bottom-right. WhatsApp only appears when a number is set. */}
      <div className="floating-fab fixed bottom-24 right-10 z-30 flex flex-col items-end gap-3">
        <ContactWidget />
        {pathname !== '/faq' && (
          <Link to="/faq" aria-label="Frequently asked questions" title="FAQ - common questions"
            className="group relative flex h-14 w-14 items-center justify-center rounded-full bg-primary text-accent shadow-lg shadow-black/20 ring-4 ring-white/70 transition hover:scale-105">
            <FiHelpCircle size={26} />
            <span className="pointer-events-none absolute right-16 whitespace-nowrap rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow transition group-hover:opacity-100">FAQ</span>
          </Link>
        )}
        {s.social?.whatsapp && (
          <a href={waLink(s.social.whatsapp)} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp"
            className="flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-black/20 transition hover:scale-105">
            <FaWhatsapp size={28} />
          </a>
        )}
      </div>
    </>
  )
}
