import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiArrowRight, FiMap, FiCompass, FiHome, FiCalendar, FiStar } from 'react-icons/fi'
import useFetch from '../../hooks/useFetch'
import ContentCard, { CardGrid, label } from '../content/ContentCard'

// A link can be an in-app path or an external URL.
export function SmartLink({ to, className, children }) {
  if (!to) return null
  return /^https?:/.test(to)
    ? <a href={to} className={className} target="_blank" rel="noopener noreferrer">{children}</a>
    : <Link to={to} className={className}>{children}</Link>
}

const btn = 'btn-lift inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-semibold transition'
const CtaButton = ({ cta, variant = 'solid' }) => cta?.label && cta?.link ? (
  <SmartLink to={cta.link} className={`${btn} ${variant === 'solid' ? 'bg-accent text-navy shadow-lg shadow-accent/30 hover:brightness-105' : 'border border-white/50 bg-white/10 text-white backdrop-blur hover:bg-white/20'}`}>{cta.label}</SmartLink>
) : null

// Writes the chosen word(s) of a title in gold italics, e.g. "Discover *Gilgit-Baltistan*".
function Highlight({ text, word }) {
  const k = word ? text.indexOf(word) : -1
  if (k < 0) return text
  return <>{text.slice(0, k)}<em className="font-semibold text-accent">{word}</em>{text.slice(k + word.length)}</>
}

function Hero({ section: { title, subtitle, config } }) {
  const images = config.images || []
  const [i, setI] = useState(0)
  const [go, setGo] = useState(false) // lets the first photo start its slow zoom right after it appears
  useEffect(() => { const r = requestAnimationFrame(() => setGo(true)); return () => cancelAnimationFrame(r) }, [])
  useEffect(() => {
    if (images.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const t = setInterval(() => setI((n) => (n + 1) % images.length), 6000)
    return () => clearInterval(t)
  }, [images.length])
  const center = config.align === 'center'
  return (
    <section className="relative isolate flex min-h-[92vh] items-center overflow-hidden bg-navy text-white">
      {images.map((src, n) => (
        <img key={src} src={src} alt="" loading={n === 0 ? 'eager' : 'lazy'}
          className={`hero-img absolute inset-0 -z-20 h-full w-full object-cover ${n === i ? 'opacity-100' : 'opacity-0'} ${n === i && go ? 'hero-img-on' : ''}`} />
      ))}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-navy/85 via-navy/50 to-navy/10" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-navy/60 to-transparent" />
      <div className={`container-page pb-24 pt-32 ${center ? 'text-center' : ''}`}>
        {config.eyebrow && <span style={{ animationDelay: '.1s' }} className="fade-up pill mb-6 border border-white/25 bg-white/10 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white backdrop-blur">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" />{config.eyebrow}</span>}
        <h1 style={{ animationDelay: '.25s' }} className={`fade-up max-w-4xl text-5xl font-semibold leading-[1.05] sm:text-6xl lg:text-7xl ${center ? 'mx-auto' : ''}`}><Highlight text={title} word={config.highlight} /></h1>
        {subtitle && <p style={{ animationDelay: '.4s' }} className={`fade-up mt-6 max-w-2xl text-lg leading-relaxed text-white/85 sm:text-xl ${center ? 'mx-auto' : ''}`}>{subtitle}</p>}
        <div style={{ animationDelay: '.55s' }} className={`fade-up mt-10 flex flex-wrap gap-4 ${center ? 'justify-center' : ''}`}>
          <CtaButton cta={config.cta} /><CtaButton cta={config.secondaryCta} variant="outline" /><CtaButton cta={config.tertiaryCta} variant="outline" />
        </div>
      </div>
      {images.length > 1 && (
        <div className="absolute bottom-8 right-8 flex gap-2">
          {images.map((src, n) => <button key={src} type="button" onClick={() => setI(n)} aria-label={`Show photo ${n + 1}`}
            className={`h-1.5 rounded-full transition-all ${n === i ? 'w-8 bg-accent' : 'w-4 bg-white/50 hover:bg-white'}`} />)}
        </div>
      )}
    </section>
  )
}

const Heading = ({ title, subtitle, eyebrow, center, dark, action }) => (title || subtitle) ? (
  <div data-reveal className={`mb-10 flex flex-wrap items-end justify-between gap-4 ${center ? 'flex-col items-center text-center' : ''}`}>
    <div className={center ? 'mx-auto' : ''}>
      {eyebrow && <p className={`eyebrow mb-3 ${dark ? '!text-accent' : ''}`}>{eyebrow}</p>}
      {title && <h2 className={`text-4xl font-semibold sm:text-5xl ${dark ? 'text-white' : 'text-primary'}`}>{title}</h2>}
      {subtitle && <p className={`mt-3 max-w-2xl text-lg ${dark ? 'text-white/70' : 'text-ink/65'} ${center ? 'mx-auto' : ''}`}>{subtitle}</p>}
    </div>
    {action}
  </div>
) : null

const MoreLink = ({ cta }) => cta?.label && cta?.link ? (
  <SmartLink to={cta.link} className="btn-lift inline-flex items-center gap-2 rounded-full border border-sand bg-white px-5 py-2.5 text-sm font-semibold text-primary shadow-sm transition hover:border-primary">
    {cta.label} <FiArrowRight />
  </SmartLink>
) : null

function TextSection({ section: { title, subtitle, config } }) {
  const center = config.align === 'center'
  return (
    <div className="container-page">
      <Heading title={title} subtitle={subtitle} eyebrow={config.eyebrow} center={center} />
      <p className={`max-w-3xl whitespace-pre-line text-lg leading-relaxed text-ink/80 ${center ? 'mx-auto text-center' : ''}`}>{config.body}</p>
    </div>
  )
}

function Banner({ section: { title, config } }) {
  return (
    <div className="container-page">
      <div className="relative isolate overflow-hidden rounded-3xl bg-primary px-8 py-14 text-white sm:px-14">
        {config.image && <img src={config.image} alt="" loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover" />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-navy/85 to-navy/30" />
        {title && <h2 className="max-w-2xl text-3xl font-semibold sm:text-4xl">{title}</h2>}
        {config.text && <p className="mt-3 max-w-2xl text-white/85">{config.text}</p>}
        <div className="mt-6"><CtaButton cta={config.cta} /></div>
      </div>
    </div>
  )
}

const ICONS = [FiMap, FiCompass, FiHome, FiCalendar, FiStar]
const COLS = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-2 lg:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-4' }
// Cards with photos look like the content cards; cards without photos become icon tiles on a dark band.
function Cards({ section: { title, subtitle, config } }) {
  const items = config.items || []
  const photos = items.some((it) => it.image)
  return (
    <div className="container-page">
      <Heading title={title} subtitle={subtitle} eyebrow={config.eyebrow} dark={!photos} center={!photos} />
      <div className={`grid gap-6 ${COLS[config.columns] || COLS[3]}`}>
        {items.map((it, n) => {
          const Icon = ICONS[n % ICONS.length]
          const body = photos ? (
            <>
              {it.image && <img src={it.image} alt="" loading="lazy" className="h-52 w-full object-cover transition-transform duration-700 group-hover:scale-105" />}
              <div className="p-5"><h3 className="text-xl font-semibold text-primary">{it.title}</h3>{it.description && <p className="mt-1.5 text-sm text-ink/70">{it.description}</p>}</div>
            </>
          ) : (
            <>
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-navy"><Icon size={22} /></span>
              <h3 className="mt-5 text-xl font-semibold text-white">{it.title}</h3>
              {it.description && <p className="mt-2 text-sm leading-relaxed text-white/65">{it.description}</p>}
              {it.link && <span className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-accent">Open <FiArrowRight className="transition-transform group-hover:translate-x-1" /></span>}
            </>
          )
          const cls = photos ? 'card group block overflow-hidden' : 'group block rounded-2xl border border-white/10 bg-white/5 p-6 transition hover:-translate-y-1 hover:bg-white/10'
          return it.link ? <SmartLink key={n} to={it.link} data-reveal={photos ? undefined : ''} className={cls}>{body}</SmartLink> : <div key={n} data-reveal={photos ? undefined : ''} className={cls}>{body}</div>
        })}
      </div>
    </div>
  )
}

function Cta({ section: { title, config } }) {
  return (
    <div className="container-page">
      <div className="relative overflow-hidden rounded-3xl bg-primary px-8 py-16 text-center text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-secondary/40 blur-3xl" />
        {config.eyebrow && <p className="eyebrow mb-3 !text-accent">{config.eyebrow}</p>}
        {title && <h2 className="relative text-4xl font-semibold sm:text-5xl">{title}</h2>}
        {config.text && <p className="relative mx-auto mt-4 max-w-2xl text-lg text-white/75">{config.text}</p>}
        <div className="relative mt-8"><CtaButton cta={config.button} /></div>
      </div>
    </div>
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
    <div className="container-page">
      <Heading title={title} subtitle={subtitle} eyebrow={config.eyebrow} action={<MoreLink cta={config.cta} />} />
      <CardGrid>{data.map(src.card)}</CardGrid>
    </div>
  )
}

// Add a new section type here and in backend validators/sectionConfigs.js.
export const SECTION_COMPONENTS = { hero: Hero, text: TextSection, banner: Banner, cards: Cards, cta: Cta, content: ContentSection }

// Sections alternate between white and a soft "mist" background; icon tiles sit on a dark navy band.
export function SectionRenderer({ section, index = 0 }) {
  const C = SECTION_COMPONENTS[section.type]
  if (!C) return null
  if (section.type === 'hero') return <C section={section} />
  const dark = section.type === 'cards' && !(section.config?.items || []).some((it) => it.image)
  const bg = dark ? 'bg-primary' : index % 2 ? 'bg-mist' : 'bg-cream'
  return <section className={`${bg} py-20 sm:py-24`}><C section={section} /></section>
}
