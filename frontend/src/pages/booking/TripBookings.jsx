import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Pagination from '../../components/ui/Pagination'
import Skeleton from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/Toast'
import { money, fmtDate, niceLabel } from '../../constants/accommodation'

const TONE = {
  requested: 'bg-amber-100 text-amber-800', pending: 'bg-amber-100 text-amber-800', accepted: 'bg-green-100 text-green-800', confirmed: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800', needs_attention: 'bg-red-100 text-red-800', cancelled: 'bg-gray-200 text-gray-700', no_hotels: 'bg-mist text-primary',
}
export const StatusBadge = ({ status, label }) => <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs font-semibold ${TONE[status] || 'bg-mist'}`}>{label || niceLabel(status)}</span>

// Lets the traveller pick another hotel for a night whose request was rejected.
function Replace({ b, index, stay, onDone }) {
  const toast = useToast()
  const [opts, setOpts] = useState(null)
  const [pick, setPick] = useState('')
  const [busy, setBusy] = useState(false)
  const open = async () => {
    try {
      const q = (await client.post('/trip-bookings/quote', { route: b.routeSlug, style: b.style, startDate: fmtDate(b.startDate), travellers: b.travellers, arrival: b.arrival })).data
      const list = (q.nights[stay.firstNight - 1]?.options || []).filter((o) => String(o._id) !== String(stay.property))
      setOpts(list); setPick(list[0]?._id || '')
    } catch (e) { toast(e.message, 'error') }
  }
  const go = async () => {
    setBusy(true)
    try { await client.patch(`/trip-bookings/${b._id}/stays/${index}/replace`, { property: pick }); toast('New hotel requested'); onDone() }
    catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }
  if (!opts) return <button type="button" onClick={open} className="mt-1 text-sm font-semibold text-secondary underline">Choose another hotel</button>
  if (!opts.length) return <p className="mt-1 text-sm text-ink/70">No other hotel is listed near this stop. Contact us or arrange this night yourself.</p>
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <select aria-label="Another hotel" value={pick} onChange={(e) => setPick(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-sand bg-white px-3 py-2 text-sm">
        {opts.map((o) => <option key={o._id} value={o._id}>{o.name} · from {money(o.priceFrom)}</option>)}</select>
      <button type="button" disabled={busy} onClick={go} className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{busy ? 'Sending…' : 'Request this hotel'}</button>
    </div>
  )
}

function Card({ b, reload, admin }) {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const cancel = async () => {
    if (!window.confirm('Cancel this trip booking? All hotel requests will be cancelled.')) return
    setCancelling(true)
    try { await client.patch(`/trip-bookings/${b._id}/cancel`); toast('Trip booking cancelled'); reload() } catch (e) { toast(e.message, 'error') } finally { setCancelling(false) }
  }
  return (
    <article className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-sm font-bold tracking-wide text-primary">{b.reference}</p>
          <h2 className="text-xl">{b.routeName} <span className="text-sm font-normal text-ink/60">· {b.styleLabel}</span></h2>
          <p className="text-sm text-ink/70">{fmtDate(b.startDate)} to {fmtDate(b.endDate)} · {b.travellers} traveller{b.travellers > 1 ? 's' : ''} · {b.rooms} room{b.rooms > 1 ? 's' : ''} · <strong>{money(b.total)}</strong></p>
          {admin && <p className="text-sm">{b.user?.name} · {b.user?.email} · {b.phone}</p>}
        </div>
        <StatusBadge status={b.status} label={b.statusLabel} />
      </div>

      {b.stays.length === 0 ? <p className="mt-3 text-sm text-ink/70">This trip has no hotels to request. Arrange your nights yourself.</p> : (
        <ul className="mt-3 divide-y divide-sand rounded-xl border border-sand">
          {b.stays.map((s, i) => (
            <li key={s.firstNight} className="p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span><strong>{s.propertyName}</strong> <span className="text-ink/60">· night{s.lastNight > s.firstNight ? 's' : ''} {s.firstNight}{s.lastNight > s.firstNight ? `-${s.lastNight}` : ''} · {fmtDate(s.checkIn)} to {fmtDate(s.checkOut)}{s.cost != null ? ` · ${money(s.cost)}` : ''}</span></span>
                <StatusBadge status={s.status} label={s.statusLabel} />
              </div>
              {s.ownerNote && <p className="mt-1 text-ink/70">Hotel note: {s.ownerNote}</p>}
              {s.history?.map((h, k) => <p key={k} className="mt-1 text-xs text-ink/60">Earlier choice: {h.propertyName} ({h.status})</p>)}
              {!admin && !b.cancelledAt && ['rejected', 'cancelled'].includes(s.status) && <Replace b={b} index={i} stay={s} onDone={reload} />}
            </li>))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="font-semibold text-secondary">{open ? '▾ Hide' : '▸ Show'} plan and costs</button>
        {!admin && !b.cancelledAt && <button type="button" disabled={cancelling} onClick={cancel} className="text-red-700 disabled:opacity-60">Cancel trip booking</button>}
      </div>
      {open && (
        <div className="mt-3 space-y-3 text-sm">
          <ol className="space-y-1">{b.days.map((d, i) => <li key={i}><strong>Day {i + 1} · {d.title}</strong>{d.destinations?.length ? <span className="text-ink/70"> — {d.destinations.join(', ')}</span> : null}</li>)}</ol>
          <table className="w-full"><tbody>
            {b.lines.map((l) => <tr key={l.key} className="border-b border-sand"><td className="py-1">{l.label} <span className="text-xs text-ink/50">{l.estimate ? '(estimate, not booked)' : '(requested from hotels)'}</span></td><td className="py-1 text-right">{money(l.amount)}</td></tr>)}
            <tr className="border-b border-sand"><td className="py-1">Safety buffer</td><td className="py-1 text-right">{money(b.buffer)}</td></tr>
            <tr><td className="py-1 font-semibold">Total</td><td className="py-1 text-right font-semibold">{money(b.total)}</td></tr>
          </tbody></table>
          {b.note && <p className="italic">Your note: “{b.note}”</p>}
          <p className="text-xs text-ink/60">Payment is arranged directly with each property. There is no online payment.</p>
        </div>
      )}
    </article>
  )
}

// mode="mine": the tourist's own trip bookings. mode="admin": every trip booking.
export default function TripBookings({ mode }) {
  const admin = mode === 'admin'
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [status, q])
  const { data, meta, loading, error, reload } = useFetch(admin ? '/trip-bookings/manage' : '/trip-bookings/mine', { status: status || undefined, q: q || undefined, page, limit: 10 })
  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">{admin ? 'Trip bookings' : 'My trip bookings'}</h1>
        {admin && <div className="flex flex-wrap gap-2">
          <input aria-label="Search by reference or traveller" placeholder="Search reference, name, email" value={q} onChange={(e) => setQ(e.target.value)} className="rounded-lg border border-sand bg-white px-3 py-2 text-sm" />
          <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-sand bg-white px-3 py-2 text-sm">
            <option value="">All</option>{[['pending', 'Pending'], ['confirmed', 'Confirmed'], ['needs_attention', 'Needs attention'], ['cancelled', 'Cancelled'], ['no_hotels', 'No hotels']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>}
      </div>
      {loading ? <Skeleton className="h-40 w-full" /> : error ? <p role="alert" className="text-red-700">{error}</p> : !data?.length
        ? <p className="card p-6 text-ink/70">{admin ? 'No trip bookings yet.' : <>No trip bookings yet. <Link to="/plan-trip" className="font-semibold text-secondary underline">Plan a trip</Link> and press "Book this trip".</>}</p>
        : data.map((b) => <Card key={b._id} b={b} reload={reload} admin={admin} />)}
      <Pagination meta={meta} onChange={setPage} />
    </div>
  )
}
