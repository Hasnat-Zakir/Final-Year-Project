import { Link } from 'react-router-dom'

export const label = (s) => String(s).replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())

// Image-first card used for destinations, regions and cultural articles.
export default function ContentCard({ to, image, title, summary, tag }) {
  return (
    <Link to={to} className="card group block overflow-hidden">
      {image
        ? <img src={image} alt="" loading="lazy" className="h-44 w-full object-cover transition-transform duration-300 group-hover:scale-105" />
        : <div className="flex h-44 items-center justify-center bg-sand/60 font-serif text-lg text-earth/70" aria-hidden>{title}</div>}
      <div className="p-4">
        {tag && <p className="mb-1 text-xs uppercase tracking-wide text-secondary">{tag}</p>}
        <h3 className="text-lg group-hover:text-primary">{title}</h3>
        {summary && <p className="mt-1 line-clamp-2 text-sm text-ink/70">{summary}</p>}
      </div>
    </Link>
  )
}

export function CardGrid({ children }) {
  return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
}

export function Empty({ children = 'Nothing to show yet.' }) {
  return <p className="rounded-xl border border-dashed border-sand p-8 text-center text-ink/60">{children}</p>
}
