import { Link, useParams } from 'react-router-dom'
import { FiMail, FiPhone, FiMapPin, FiClock, FiNavigation } from 'react-icons/fi'
import { FaFacebook, FaInstagram, FaTwitter, FaYoutube, FaWhatsapp } from 'react-icons/fa'
import useFetch from '../../hooks/useFetch'
import Skeleton from '../../components/ui/Skeleton'
import { useSettings } from '../../context/SettingsContext'
import { useAuth } from '../../context/AuthContext'
import NotFound from './NotFound'

// The About page also shows the site's contact details (there is no separate Contact page in the menu).
const CONTACT_ON = ['about-us', 'about']
const SOCIAL = [
  ['facebook', FaFacebook, 'Facebook', (v) => v], ['instagram', FaInstagram, 'Instagram', (v) => v], ['twitter', FaTwitter, 'Twitter / X', (v) => v],
  ['youtube', FaYoutube, 'YouTube', (v) => v], ['whatsapp', FaWhatsapp, 'WhatsApp', (v) => `https://wa.me/${String(v).replace(/\D/g, '')}`],
]

function Item({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-4 rounded-2xl border border-sand bg-white p-5 shadow-sm">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-amber-700"><Icon size={20} /></span>
      <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-ink/50">{label}</p><div className="mt-1 break-words text-ink">{children}</div></div>
    </div>
  )
}

function ContactDetails() {
  const { settings: s } = useSettings()
  const { can } = useAuth()
  const c = s.contact || {}
  const social = SOCIAL.filter(([k]) => s.social?.[k])
  const any = c.email || c.phones?.length || c.address || c.hours || c.mapLink || social.length
  if (!any) {
    // Visitors see nothing until details exist; admins get a reminder of where to add them.
    return can?.('settings:manage') ? (
      <p className="mt-12 rounded-2xl border-2 border-dashed border-sand p-6 text-sm text-ink/60">
        Contact details will show here. Add your email, phone, address and social links in{' '}
        <Link to="/admin/settings" className="font-semibold text-secondary underline">Admin → Website settings → Contact &amp; social</Link>.
      </p>
    ) : null
  }
  return (
    <section id="contact" className="mt-14 scroll-mt-24">
      <p className="eyebrow mb-2">Get in touch</p>
      <h2 className="mb-6 text-3xl font-semibold text-primary">Contact us</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {c.email && <Item icon={FiMail} label="Email"><a href={`mailto:${c.email}`} className="text-secondary hover:underline">{c.email}</a></Item>}
        {c.phones?.length > 0 && <Item icon={FiPhone} label="Phone">{c.phones.map((p) => <a key={p} href={`tel:${p}`} className="block text-secondary hover:underline">{p}</a>)}</Item>}
        {c.address && <Item icon={FiMapPin} label="Address">{c.address}</Item>}
        {c.hours && <Item icon={FiClock} label="Opening hours">{c.hours}</Item>}
        {c.mapLink && <Item icon={FiNavigation} label="Find us"><a href={c.mapLink} target="_blank" rel="noopener noreferrer" className="text-secondary hover:underline">Open in maps ↗</a></Item>}
      </div>
      {social.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-3">
          {social.map(([k, Icon, name, href]) => (
            <a key={k} href={href(s.social[k])} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-sand bg-white px-4 py-2 text-sm font-medium text-primary shadow-sm transition hover:border-primary"><Icon />{name}</a>
          ))}
        </div>
      )}
    </section>
  )
}

// Body HTML is sanitised server-side (xss whitelist) before it is stored.
export default function CmsPage() {
  const { slug } = useParams()
  const { data, loading, error } = useFetch(`/pages/slug/${slug}`)
  if (loading) return <div className="container-page py-10"><Skeleton className="h-8 w-1/3" /></div>
  if (error) return <NotFound />
  return (
    <article className="container-page max-w-4xl py-16">
      <h1 className="mb-8 text-5xl font-semibold text-primary">{data.title}</h1>
      <div className="space-y-4 text-lg leading-relaxed text-ink/85 [&_a]:text-secondary [&_a]:underline [&_h2]:mt-6 [&_h2]:text-2xl [&_img]:rounded-xl [&_ul]:list-disc [&_ul]:pl-5" dangerouslySetInnerHTML={{ __html: data.body }} />
      {CONTACT_ON.includes(slug) && <ContactDetails />}
    </article>
  )
}
