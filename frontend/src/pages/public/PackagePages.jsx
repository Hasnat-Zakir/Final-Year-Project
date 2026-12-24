import { Link, useParams } from 'react-router-dom'
import useFetch from '../../hooks/useFetch'
import ListPage from '../../components/content/ListPage'
import ContentCard, { CardGrid } from '../../components/content/ContentCard'
import Skeleton from '../../components/ui/Skeleton'
import { fmtDate, money } from '../../constants/accommodation'
import NotFound from './NotFound'
import BookingForm from '../booking/BookingForm'
import ArticleLayout, { Body } from '../../components/content/ArticleLayout'

export function PackageCard({ p }) {
  return (
    <ContentCard to={`/packages/${p.slug}`} image={p.images?.[0]} title={p.title} summary={p.summary}
      tag={`${fmtDate(p.departureDate)} · ${p.durationDays} days · ${money(p.price)}${p.availableSeats === 0 ? ' · SOLD OUT' : ''}`} />
  )
}

export function PackageList() {
  const { data: dests } = useFetch('/destinations', { limit: 50 })
  return (
    <div className="container-page py-10">
      <h1 className="text-4xl text-primary">Tour packages</h1>
      <p className="mt-2 mb-6 max-w-2xl text-ink/70">Upcoming group tours from verified agencies.</p>
      <ListPage endpoint="/packages" searchLabel="Search tours" empty="No upcoming tours match your search."
        numberFilters={[{ key: 'minPrice', label: 'Min price (PKR)' }, { key: 'maxPrice', label: 'Max price (PKR)' }]}
        filters={[{ key: 'destination', label: 'Any destination', options: (dests || []).map((d) => ({ value: d.slug, label: d.name })) }]}
        renderItem={(p) => <PackageCard key={p._id} p={p} />} />
    </div>
  )
}

const List = ({ title, items, tone }) => items?.length ? (
  <div><h3 className="mb-2 text-lg">{title}</h3><ul className="space-y-1 text-sm">{items.map((i, n) => <li key={n}><span className={tone}>{tone === 'text-primary' ? '✓' : '✕'}</span> {i}</li>)}</ul></div>
) : null

export function PackageDetail() {
  const { slug } = useParams()
  const { data: p, loading, error } = useFetch(`/packages/${slug}`)
  if (loading) return <div className="container-page py-10"><Skeleton className="h-10 w-1/3" /></div>
  if (error) return <NotFound />
  const c = p.agency.contact || {}
  return (
    <ArticleLayout
      eyebrow={<>by <Link to={`/agencies/${p.agency.slug}`} className="underline">{p.agency.name}</Link> <span className="ml-1 rounded bg-green-100 px-2 py-0.5 text-xs text-green-800">✓ Verified</span></>}
      title={p.title} lead={p.summary} images={p.images}
      side={<dl className="card grid grid-cols-2 gap-4 p-5">
        <div className="col-span-2"><dt className="text-xs uppercase text-ink/60">Price</dt><dd className="text-2xl text-primary">{money(p.price)} <span className="text-xs text-ink/60">per person</span></dd></div>
        <div><dt className="text-xs uppercase text-ink/60">Departure</dt><dd>{fmtDate(p.departureDate)}</dd></div>
        <div><dt className="text-xs uppercase text-ink/60">Return</dt><dd>{fmtDate(p.returnDate)} ({p.durationDays} days)</dd></div>
        <div className="col-span-2"><dt className="text-xs uppercase text-ink/60">Seats left</dt><dd>{p.availableSeats === 0 ? <span className="text-red-700">Sold out</span> : `${p.availableSeats} of ${p.maxCapacity}`}</dd></div>
      </dl>}
      below={<>
        {p.destinations?.length > 0 && <section className="mt-8"><h2 className="mb-3 text-2xl">Destinations</h2>
          <CardGrid>{p.destinations.map((d) => <ContentCard key={d._id} to={`/destinations/${d.slug}`} image={d.images?.[0]} title={d.name} summary={d.summary} />)}</CardGrid></section>}
        <BookingForm pkg={p} />
        {(c.phone || c.email) && <p className="mt-4 text-sm text-ink/70">Questions? Contact the agency: {c.phone && <a className="text-secondary" href={`tel:${c.phone}`}>{c.phone}</a>} {c.email && <a className="text-secondary" href={`mailto:${c.email}`}>{c.email}</a>}</p>}
      </>}
    >
      <Body html={p.description} />
      {p.itinerary?.length > 0 && <section><h2 className="mb-3 text-2xl">Itinerary</h2>
        <ol className="space-y-4">{p.itinerary.map((i) => <li key={i.day} className="card p-4"><p className="text-xs uppercase text-secondary">Day {i.day}</p><h3 className="text-lg">{i.title}</h3>{i.description && <p className="mt-1 text-sm">{i.description}</p>}</li>)}</ol></section>}
      <section className="grid gap-6 sm:grid-cols-2"><List title="Included" items={p.included} tone="text-primary" /><List title="Not included" items={p.excluded} tone="text-red-700" /></section>
    </ArticleLayout>
  )
}
