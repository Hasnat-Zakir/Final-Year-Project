import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import { useAuth } from '../../context/AuthContext'
import ListPage from '../../components/content/ListPage'
import ContentCard from '../../components/content/ContentCard'
import Skeleton from '../../components/ui/Skeleton'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import MiniMap from '../../components/map/MiniMap'
import Reviews from '../../components/engage/Reviews'
import { useToast } from '../../components/ui/Toast'
import { FACILITIES, PROPERTY_TYPES, money, niceLabel } from '../../constants/accommodation'
import NotFound from './NotFound'

export function StayList() {
  const { data: regions } = useFetch('/regions', { limit: 50 })
  return (
    <div className="container-page py-10">
      <h1 className="text-4xl text-primary">Hotels, resorts &amp; stays</h1>
      <p className="mt-2 mb-6 max-w-2xl text-ink/70">Find a place to stay across Gilgit-Baltistan.</p>
      <ListPage
        endpoint="/properties" searchLabel="Search by name or place" empty="No properties match your search."
        numberFilters={[{ key: 'minPrice', label: 'Min price (PKR)' }, { key: 'maxPrice', label: 'Max price (PKR)' }]}
        filters={[
          { key: 'type', label: 'All types', options: PROPERTY_TYPES },
          { key: 'region', label: 'All regions', options: (regions || []).map((r) => ({ value: r.slug, label: r.name })) },
          { key: 'facilities', label: 'Any facility', options: FACILITIES },
        ]}
        renderItem={(p) => (
          <ContentCard key={p._id} to={`/stay/${p.slug}`} image={p.images?.[0]} title={p.name} summary={p.summary}
            tag={`${niceLabel(p.type)} · ${p.region?.name}${p.priceFrom != null ? ` · from ${money(p.priceFrom)}` : ''}`} />
        )}
      />
    </div>
  )
}

function BookingPanel({ property }) {
  const { user } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const toast = useToast()
  const [q, setQ] = useState({ checkIn: '', checkOut: '', guests: 2 })
  const [avail, setAvail] = useState(null)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ phone: '', note: '' })
  const [error, setError] = useState('')
  const today = new Date().toISOString().slice(0, 10)

  const check = async (e) => {
    e.preventDefault(); setError(''); setAvail(null); setBusy(true)
    try { setAvail((await client.get(`/properties/${property.slug}/availability`, { params: q })).data) } catch (er) { setError(er.message) } finally { setBusy(false) }
  }
  const book = async (roomId) => {
    if (!user) return nav('/login', { state: { from: loc.pathname } })
    if (user.role.name !== 'tourist') return toast('Only tourist accounts can request bookings.', 'error')
    try {
      await client.post('/room-bookings', { room: roomId, ...q, guests: Number(q.guests), phone: form.phone || undefined, note: form.note || undefined })
      toast('Request sent. The owner will confirm or decline it.'); nav('/dashboard/stays')
    } catch (er) { toast(er.message, 'error') }
  }

  return (
    <section className="mt-10" aria-labelledby="rooms-h">
      <h2 id="rooms-h" className="mb-3 text-2xl">Rooms &amp; availability</h2>
      <form onSubmit={check} className="card mb-4 flex flex-wrap items-end gap-3 p-4">
        <Input label="Check-in" type="date" min={today} value={q.checkIn} onChange={(e) => setQ({ ...q, checkIn: e.target.value })} required />
        <Input label="Check-out" type="date" min={q.checkIn || today} value={q.checkOut} onChange={(e) => setQ({ ...q, checkOut: e.target.value })} required />
        <Input label="Guests" type="number" min="1" max="100" value={q.guests} onChange={(e) => setQ({ ...q, guests: e.target.value })} className="w-24" required />
        <Button type="submit" loading={busy}>Check availability</Button>
      </form>
      {error && <p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}
      {avail && (
        <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2">
          <Input label="Phone (so the owner can reach you)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <Input label="Note to the owner (optional)" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        </div>
      )}
      <ul className="space-y-3">
        {property.rooms.map((r) => {
          const a = avail?.rooms.find((x) => x.roomId === r._id)
          return (
            <li key={r._id} className="card flex flex-wrap items-center gap-4 p-4">
              {r.images?.[0] && <img src={r.images[0]} alt="" loading="lazy" className="h-20 w-28 rounded-lg object-cover" />}
              <div className="min-w-0 flex-1">
                <h3 className="text-lg">{r.name}</h3>
                <p className="text-sm text-ink/70">{niceLabel(r.type)} · sleeps {r.capacity} · {money(r.pricePerNight)} / night</p>
                {r.description && <p className="mt-1 text-sm">{r.description}</p>}
              </div>
              {a && (a.fits
                ? <div className="text-right"><p className="text-sm">{a.unitsNeeded} room{a.unitsNeeded > 1 ? 's' : ''} · {avail.nights} night{avail.nights > 1 ? 's' : ''}</p>
                    <p className="font-medium">{money(a.total)}</p><Button onClick={() => book(r._id)} className="mt-2">Request to book</Button></div>
                : <p className="text-sm text-red-700">Not available for these dates</p>)}
            </li>
          )
        })}
        {!property.rooms.length && <li className="text-ink/60">The owner has not listed rooms yet.</li>}
      </ul>
      <p className="mt-3 text-xs text-ink/60">This sends a request. Your room is held only once the owner accepts it. Payment is arranged directly with the property.</p>
    </section>
  )
}

export function StayDetail() {
  const { slug } = useParams()
  const { data: p, loading, error } = useFetch(`/properties/${slug}`)
  if (loading) return <div className="container-page py-10"><Skeleton className="h-10 w-1/3" /></div>
  if (error) return <NotFound />
  const c = p.contact || {}
  return (
    <div>
      {p.images?.[0] && <img src={p.images[0]} alt={p.name} className="h-72 w-full object-cover sm:h-96" />}
      <div className="container-page py-10">
        <p className="text-sm text-secondary">{niceLabel(p.type)} · <Link to={`/regions/${p.region.slug}`} className="underline">{p.region.name}</Link></p>
        <h1 className="mt-1 text-4xl text-primary">{p.name}</h1>
        {p.address && <p className="mt-1 text-ink/70">{p.address}</p>}
        {p.summary && <p className="mt-3 max-w-2xl text-lg">{p.summary}</p>}
        {p.facilities?.length > 0 && <ul className="mt-4 flex flex-wrap gap-2">{p.facilities.map((f) => <li key={f} className="rounded-full bg-sand px-3 py-1 text-sm">{niceLabel(f)}</li>)}</ul>}
        {p.description && <div className="mt-6 max-w-3xl space-y-4 leading-relaxed" dangerouslySetInnerHTML={{ __html: p.description }} />}
        {p.images?.length > 1 && <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">{p.images.slice(1).map((s) => <img key={s} src={s} alt="" loading="lazy" className="h-32 w-full rounded-lg object-cover" />)}</div>}
        <BookingPanel property={p} />
        <section className="mt-10 grid gap-6 lg:grid-cols-2">
          <div><h2 className="mb-3 text-2xl">Contact</h2>
            <ul className="space-y-1 text-sm">
              {c.phone && <li>Phone: <a className="text-secondary" href={`tel:${c.phone}`}>{c.phone}</a></li>}
              {c.whatsapp && <li>WhatsApp: {c.whatsapp}</li>}
              {c.email && <li>Email: <a className="text-secondary" href={`mailto:${c.email}`}>{c.email}</a></li>}
              {c.website && <li><a className="text-secondary" href={c.website} target="_blank" rel="noopener noreferrer">Website</a></li>}
              {!c.phone && !c.email && !c.whatsapp && !c.website && <li className="text-ink/60">No contact details listed.</li>}
            </ul></div>
          <div><MiniMap lat={p.lat} lng={p.lng} label={p.name} height={240} /><Link className="mt-2 inline-block text-sm text-secondary underline" to={`/map?to=${p.lat},${p.lng},${encodeURIComponent(p.name)}`}>Plan a route here</Link></div>
        </section>
        <Reviews targetType="property" target={p._id} />
      </div>
    </div>
  )
}
