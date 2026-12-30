import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Pagination from '../../components/ui/Pagination'
import Skeleton from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/Toast'
import { money, fmtDate, niceLabel } from '../../constants/accommodation'
import { METHOD_LABEL } from '../../constants/booking'
import { openPrivateFile } from '../../utils/files'

const TONE = {
  pending: 'bg-amber-100 text-amber-800', accepted: 'bg-green-100 text-green-800', confirmed: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800', needs_attention: 'bg-red-100 text-red-800', cancelled: 'bg-gray-200 text-gray-700', no_hotels: 'bg-mist text-primary',
}
export const StatusBadge = ({ status, label }) => <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs font-semibold ${TONE[status] || 'bg-mist'}`}>{label || niceLabel(status)}</span>

function Card({ b, reload, admin }) {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const act = async (action, ask) => {
    let note
    if (ask) { note = window.prompt(ask, ''); if (note === null) return }
    if (action === 'cancel' && !window.confirm('Cancel this trip booking?')) return
    setBusy(true)
    try { await client.patch(`/trip-bookings/${b._id}/${action}`, action === 'cancel' ? undefined : { note: note || '' }); toast(action === 'confirm' ? 'Trip confirmed. The tourist has been told.' : 'Updated'); reload() }
    catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }
  return (
    <article className="card p-4 sm:p-5">
      {!admin && b.status === 'confirmed' && (
        <div role="status" className="-mx-1 mb-4 rounded-xl bg-green-50 p-4 text-center ring-1 ring-green-200">
          <p className="text-2xl" aria-hidden>🎉</p>
          <p className="text-xl font-semibold text-green-900">Congratulations! Your trip is booked.</p>
          <p className="text-sm text-green-900/80">{b.routeName} · {fmtDate(b.startDate)} to {fmtDate(b.endDate)}. Have a wonderful journey!</p>
          {b.adminNote && <p className="mt-1 text-sm italic text-green-900/80">“{b.adminNote}”</p>}
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-sm font-bold tracking-wide text-primary">{b.reference}</p>
          <h2 className="text-xl">{b.routeName} <span className="text-sm font-normal text-ink/60">· {b.styleLabel}</span></h2>
          <p className="text-sm text-ink/70">{fmtDate(b.startDate)} to {fmtDate(b.endDate)} · {b.travellers} traveller{b.travellers > 1 ? 's' : ''} · estimated <strong>{money(b.total)}</strong></p>
          {admin && <p className="text-sm">{b.user?.name} · {b.user?.email} · {b.phone}</p>}
        </div>
        <StatusBadge status={b.status} label={b.statusLabel} />
      </div>
      {b.status === 'rejected' && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">This booking was not approved.{b.adminNote ? ` Reason: ${b.adminNote}` : ''}</p>}
      {b.status === 'pending' && !admin && <p className="mt-3 text-sm text-ink/70">Waiting for an administrator to confirm your trip.</p>}
      {b.note && <p className="mt-2 text-sm italic">Note: “{b.note}”</p>}
      {b.payment && (
        <p className="mt-2 rounded-lg bg-mist p-2 text-sm">Advance paid{b.payment.amount ? <> <strong>{money(b.payment.amount)}</strong></> : ''} {b.payment.method !== 'other' && <> via <strong>{METHOD_LABEL[b.payment.method] || b.payment.method}</strong></>}{b.payment.transactionRef && <> · transaction ID <strong>{b.payment.transactionRef}</strong></>}
          {b.payment.accountSnapshot?.accountNumber && <span className="text-ink/70"> · sent to {b.payment.accountSnapshot.accountNumber}</span>}
          {b.payment.hasReceipt && <button type="button" className="ml-2 font-semibold text-secondary underline" onClick={() => openPrivateFile(`/trip-bookings/${b._id}/receipt`).catch((e) => toast(e.message, 'error'))}>View screenshot</button>}</p>)}

      <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="font-semibold text-secondary">{open ? '▾ Hide' : '▸ Show'} plan and costs</button>
        {admin && b.status === 'pending' && <>
          <button type="button" disabled={busy} onClick={() => act('confirm', 'Optional message to the tourist:')} className="rounded-full bg-green-700 px-4 py-1.5 font-semibold text-white disabled:opacity-60">Confirm trip</button>
          <button type="button" disabled={busy} onClick={() => act('reject', 'Reason for the tourist (optional):')} className="font-semibold text-red-700 disabled:opacity-60">Reject</button></>}
        {!admin && ['pending', 'confirmed'].includes(b.status) && <button type="button" disabled={busy} onClick={() => act('cancel')} className="text-red-700 disabled:opacity-60">Cancel trip booking</button>}
      </div>
      {open && (
        <div className="mt-3 space-y-3 text-sm">
          <ol className="space-y-1">{b.days.map((d, i) => <li key={i}><strong>Day {i + 1} · {d.title}</strong>{d.destinations?.length ? <span className="text-ink/70"> — {d.destinations.join(', ')}</span> : null}</li>)}</ol>
          {b.stays.length > 0 && <p><strong>Planned hotels:</strong> {b.stays.map((s) => `${s.propertyName} (night${s.lastNight > s.firstNight ? 's' : ''} ${s.firstNight}${s.lastNight > s.firstNight ? `-${s.lastNight}` : ''})`).join(', ')}</p>}
          <table className="w-full"><tbody>
            {b.lines.map((l) => <tr key={l.key} className="border-b border-sand"><td className="py-1">{l.label} <span className="text-xs text-ink/50">(estimate)</span></td><td className="py-1 text-right">{money(l.amount)}</td></tr>)}
            <tr className="border-b border-sand"><td className="py-1">Safety buffer</td><td className="py-1 text-right">{money(b.buffer)}</td></tr>
            <tr><td className="py-1 font-semibold">Total (estimate)</td><td className="py-1 text-right font-semibold">{money(b.total)}</td></tr>
          </tbody></table>
          <p className="text-xs text-ink/60">Hotels, transport, food and entry fees are estimates and are not booked through the site. Payment is arranged directly.</p>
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
            <option value="">All</option>{[['pending', 'Waiting for confirmation'], ['confirmed', 'Confirmed'], ['rejected', 'Not approved'], ['cancelled', 'Cancelled']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>}
      </div>
      {loading ? <Skeleton className="h-40 w-full" /> : error ? <p role="alert" className="text-red-700">{error}</p> : !data?.length
        ? <p className="card p-6 text-ink/70">{admin ? 'No trip bookings yet.' : <>No trip bookings yet. <Link to="/plan-trip" className="font-semibold text-secondary underline">Plan a trip</Link> and press "Book this trip".</>}</p>
        : data.map((b) => <Card key={b._id} b={b} reload={reload} admin={admin} />)}
      <Pagination meta={meta} onChange={setPage} />
    </div>
  )
}
