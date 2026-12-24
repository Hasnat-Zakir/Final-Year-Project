import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiArrowRight } from 'react-icons/fi'
import { thumbOf } from './Slideshow'

export const label = (s) => String(s).replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())

// Image-first card used for destinations, regions, cultural articles, stays and tours.
// With several pictures the card fades from one to the next by itself (not for people who prefer reduced motion).
function Cover({ pics, title }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (pics.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const t = setInterval(() => setI((x) => (x + 1) % pics.length), 3500 + Math.floor(Math.random() * 800))
    return () => clearInterval(t)
  }, [pics.length])
  return pics.map((src, k) => (
    <img key={src} src={thumbOf(src)} alt={k === 0 ? title : ''} loading="lazy" aria-hidden={k !== i}
      className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 group-hover:scale-105 ${k === i ? 'opacity-100' : 'opacity-0'}`} />
  ))
}

export default function ContentCard({ to, image, images, title, summary, tag }) {
  const pics = [...new Set([image, ...(images || [])].filter(Boolean))]
  return (
    <Link to={to} className="card group flex flex-col overflow-hidden">
      <div className="relative h-56 overflow-hidden">
        {pics.length > 0
          ? (pics.length === 1
            ? <img src={thumbOf(pics[0])} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" />
            : <Cover pics={pics} title={title} />)
          : <div className="flex h-full items-center justify-center bg-gradient-to-br from-mist via-white to-sand p-6 text-center font-serif text-2xl italic text-primary/40" aria-hidden>{title}</div>}
        {pics.length > 0 && <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy/40 via-transparent to-transparent" />}
        {tag && <span className="pill absolute left-3 top-3 bg-white/90 text-[11px] uppercase tracking-wide text-primary shadow-sm backdrop-blur">{tag}</span>}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-xl font-semibold text-primary">{title}</h3>
        {summary && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink/70">{summary}</p>}
        <span className="mt-auto flex items-center gap-1.5 pt-4 text-sm font-semibold text-secondary">
          Explore <FiArrowRight className="transition-transform group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  )
}

export function CardGrid({ children }) {
  return <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
}

export function Empty({ children = 'Nothing to show yet.' }) {
  return <p className="rounded-2xl border border-dashed border-sand bg-white p-10 text-center text-ink/60">{children}</p>
}
