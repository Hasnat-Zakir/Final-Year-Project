import { Link } from 'react-router-dom'
import useFetch from '../../hooks/useFetch'
import { thumbOf } from '../content/Slideshow'

// Endless horizontal strip of destination photos from the /destinations API. Pauses on hover or keyboard focus.
// For people who prefer reduced motion it becomes a plain scrollable row.
export default function DestinationStrip() {
  const { data } = useFetch('/destinations', { limit: 24 })
  const items = (data || []).filter((d) => d.images?.[0]).slice(0, 16)
  if (items.length < 4) return null
  const tile = (d, copy) => (
    <Link key={`${copy}-${d._id}`} to={`/destinations/${d.slug}`} tabIndex={copy ? -1 : undefined} aria-hidden={copy ? true : undefined}
      className="group relative block h-44 w-64 shrink-0 overflow-hidden rounded-2xl sm:h-52 sm:w-72">
      <img src={thumbOf(d.images[0])} alt={copy ? '' : d.name} loading="lazy" draggable="false" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" />
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy/80 to-transparent p-3 pt-8 text-sm font-semibold text-white">{d.name}</span>
    </Link>
  )
  return (
    <section aria-label="Destination gallery" data-no-reveal className="overflow-hidden bg-cream py-14">
      <div className="strip-viewport">
        <div className="strip-track flex w-max gap-4 px-2">
          {items.map((d) => tile(d, 0))}
          {items.map((d) => tile(d, 1))}
        </div>
      </div>
    </section>
  )
}
