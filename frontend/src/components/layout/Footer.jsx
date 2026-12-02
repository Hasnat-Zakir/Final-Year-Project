import { Link } from 'react-router-dom'
import { FaFacebook, FaInstagram, FaTwitter, FaYoutube, FaWhatsapp } from 'react-icons/fa'
import { useSettings } from '../../context/SettingsContext'

const SOCIAL = [
  ['facebook', FaFacebook, (v) => v], ['instagram', FaInstagram, (v) => v], ['twitter', FaTwitter, (v) => v],
  ['youtube', FaYoutube, (v) => v], ['whatsapp', FaWhatsapp, (v) => `https://wa.me/${String(v).replace(/\D/g, '')}`],
]

export default function Footer() {
  const { settings: s } = useSettings()
  const year = new Date().getFullYear()
  return (
    <footer className="mt-16 border-t border-sand bg-sand/40 py-10 text-sm">
      <div className="container-page grid gap-8 sm:grid-cols-3">
        <div>
          <p className="font-serif text-lg text-primary">{s.siteName}</p>
          {s.description && <p className="mt-2 text-ink/70">{s.description}</p>}
        </div>
        <div className="space-y-1">
          <p className="font-medium">Contact</p>
          {s.contact?.email && <p><a href={`mailto:${s.contact.email}`} className="hover:underline">{s.contact.email}</a></p>}
          {s.contact?.phones?.map((p) => <p key={p}><a href={`tel:${p}`} className="hover:underline">{p}</a></p>)}
          {s.contact?.address && <p className="text-ink/70">{s.contact.address}</p>}
          <div className="flex gap-3 pt-2">
            {SOCIAL.filter(([k]) => s.social?.[k]).map(([k, Icon, href]) => (
              <a key={k} href={href(s.social[k])} target="_blank" rel="noopener noreferrer" aria-label={k} className="text-primary hover:text-secondary"><Icon size={20} /></a>
            ))}
          </div>
        </div>
        <div className="space-y-1">
          <p className="font-medium">Links</p>
          {s.footer?.links?.map((l) => <p key={l.path}><Link to={l.path} className="hover:underline">{l.label}</Link></p>)}
        </div>
      </div>
      <div className="container-page mt-8 flex flex-col justify-between gap-1 border-t border-sand pt-4 text-ink/60 sm:flex-row">
        <p>{s.footer?.text || `© ${year} ${s.siteName}`}</p>
        <p>Map data © OpenStreetMap contributors</p>
      </div>
    </footer>
  )
}
