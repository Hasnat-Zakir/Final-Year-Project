import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import useFetch from '../../hooks/useFetch'
import ContentCard, { CardGrid, label } from '../content/ContentCard'

// A link can be an in-app path or an external URL.
export function SmartLink({ to, className, children }) {
  if (!to) return null
  return /^https?:/.test(to)
    ? <a href={to} className={className} target="_blank" rel="noopener noreferrer">{children}</a>
    : <Link to={to} className={className}>{children}</Link>
}

const btn = 'inline-block rounded-lg px-5 py-2.5 text-sm font-medium transition-colors'
const CtaButton = ({ cta, variant = 'solid' }) => cta?.label && cta?.link ? (
  <SmartLink to={cta.link} className={`${btn} ${variant === 'solid' ? 'bg-primary text-white hover:bg-primary/90' : 'border border-white/70 text-white hover:bg-white/10'}`}>{cta.label}</SmartLink>
) : null

function Hero({ section: { title, subtitle, config } }) {
  const images = config.images || []
  const [i, setI] = useState(0)
  useEffect(() => {
    if (images.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setI((n) => (n + 1) % images.length), 6000)
    return () => clearInterval(t)
  }, [images.length])
  const center = config.align === 'center'
  return (
    <section className="relative isolate flex min-h-[60vh] items-center overflow-hidden bg-secondary text-white">
      {images.map((src, n) => (
        <img key={src} src={src} alt="" loading={n === 0 ? 'eager' : 'lazy'}
          className={`absolute inset-0 -z-20 h-full w-full object-cover transition-opacity duration-1000 ${n === i ? 'opacity-100' : 'opacity-0'}`} />
      ))}
      <div className="absolute inset-0 -z-10 bg-black/40" />
      <div className={`container-page py-20 ${center ? 'text-center' : ''}`}>
        <h1 className="max-w-3xl text-4xl sm:text-5xl lg:text-6xl" style={center ? { marginInline: 'auto' } : undefined}>{title}</h1>
        {subtitle && <p className="mt-4 max-w-2xl text-lg text-white/90" style={center ? { marginInline: 'auto' } : undefined}>{subtitle}</p>}
        <div className={`mt-8 flex flex-wrap gap-3 ${center ? 'justify-center' : ''}`}>
          <CtaButton cta={config.cta} /><CtaButton cta={config.secondaryCta} variant="outline" />
        </div>
      </div>
    </section>
  )
}

const Heading = ({ title, subtitle, center }) => (title || subtitle) ? (
  <div className={`mb-8 ${center ? 'text-center' : ''}`}>
    {title && <h2 className="text-3xl text-primary">{title}</h2>}
    {subtitle && <p className="mt-2 max-w-2xl text-ink/70" style={center ? { marginInline: 'auto' } : undefined}>{subtitle}</p>}
  </div>
) : null

function TextSection({ section: { title, subtitle, config } }) {
  const center = config.align === 'center'
  return (
    <section className="container-page py-12">
      <Heading title={title} subtitle={subtitle} center={center} />
      <p className={`max-w-3xl whitespace-pre-line leading-relaxed ${center ? 'text-center' : ''}`} style={center ? { marginInline: 'auto' } : undefined}>{config.body}</p>
    </section>
  )
}

function Banner({ section: { title, config } }) {
  return (
    <section className="container-page py-8">
      <div className="relative isolate overflow-hidden rounded-xl bg-earth px-6 py-10 text-white sm:px-10">
        {config.image && <img src={config.image} alt="" loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover" />}
        <div className="absolute inset-0 -z-10 bg-black/45" />
        {title && <h2 className="text-2xl sm:text-3xl">{title}</h2>}
        {config.text && <p className="mt-2 max-w-2xl">{config.text}</p>}
        <div className="mt-4"><CtaButton cta={config.cta} /></div>
      </div>
    </section>
  )
}

const COLS = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-2 lg:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-4' }
function Cards({ section: { title, subtitle, config } }) {
  return (
    <section className="container-page py-12">
      <Heading title={title} subtitle={subtitle} />
      <div className={`grid gap-6 ${COLS[config.columns] || COLS[3]}`}>
        {config.items?.map((it, n) => {
          const body = (
            <>
              {it.image && <img src={it.image} alt="" loading="lazy" className="h-44 w-full object-cover" />}
              <div className="p-4"><h3 className="text-lg">{it.title}</h3>{it.description && <p className="mt-1 text-sm text-ink/70">{it.description}</p>}</div>
            </>
          )
          return it.link
            ? <SmartLink key={n} to={it.link} className="card block overflow-hidden">{body}</SmartLink>
            : <div key={n} className="card overflow-hidden">{body}</div>
        })}
      </div>
    </section>
  )
}

function Cta({ section: { title, config } }) {
  return (
    <section className="bg-sand/60 py-12">
      <div className="container-page text-center">
        {title && <h2 className="text-3xl text-primary">{title}</h2>}
        {config.text && <p className="mx-auto mt-2 max-w-2xl">{config.text}</p>}
        <div className="mt-5"><CtaButton cta={config.button} /></div>
      </div>
    </section>
  )
}

const SOURCES = {
  destinations: { url: '/destinations', card: (d) => <ContentCard key={d._id} to={`/destinations/${d.slug}`} image={d.images?.[0]} title={d.name} summary={d.summary} tag={`${label(d.category)} · ${d.region?.name}`} /> },
  regions: { url: '/regions', card: (r) => <ContentCard key={r._id} to={`/regions/${r.slug}`} image={r.image || r.images?.[0]} title={r.name} summary={r.summary} /> },
  culture: { url: '/culture/articles', card: (a) => <ContentCard key={a._id} to={`/culture/${a.category.slug}/${a.slug}`} image={a.images?.[0]} title={a.title} summary={a.summary} tag={a.category.name} /> },
}

// Pulls published items from the database, so the homepage stays in sync with the CMS.
function ContentSection({ section: { title, subtitle, config } }) {
  const src = SOURCES[config.source] || SOURCES.destinations
  const { data } = useFetch(src.url, { limit: config.limit || 6, featured: config.featuredOnly === false ? undefined : true, category: config.source === 'culture' ? config.category || undefined : undefined })
  if (!data?.length) return null
  return (
    <section className="container-page py-12">
      <Heading title={title} subtitle={subtitle} />
      <CardGrid>{data.map(src.card)}</CardGrid>
      {config.cta?.label && <div className="mt-6"><SmartLink to={config.cta.link} className="text-secondary underline">{config.cta.label} →</SmartLink></div>}
    </section>
  )
}

// Add a new section type here and in backend validators/sectionConfigs.js.
export const SECTION_COMPONENTS = { hero: Hero, text: TextSection, banner: Banner, cards: Cards, cta: Cta, content: ContentSection }

export function SectionRenderer({ section }) {
  const C = SECTION_COMPONENTS[section.type]
  return C ? <C section={section} /> : null
}
