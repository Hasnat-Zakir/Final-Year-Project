import { useEffect, useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Pagination from '../../components/ui/Pagination'
import { useToast } from '../../components/ui/Toast'
import { BOOKING_STYLE, PAY_STYLE, label } from '../../constants/booking'
import { fmtDate, money } from '../../constants/accommodation'

// mode="requests": all bookings with accept/reject/cancel/complete. mode="participants": confirmed travellers only.
export default function AgencyBookings({ mode }) {
  const toast = useToast()
  const participants = mode === 'participants'
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [status])
  const { data, meta, loading, reload } = useFetch('/agency/me/bookings', { status: participants ? 'confirmed' : status || undefined, page, limit: 15 })

  const act = async (b, action, ask) => {
    let note
    if (ask) { note = window.prompt(ask, ''); if (note === null) return }
    try {
      await client.patch(action === 'cancel' ? `/bookings/${b._id}/cancel` : `/agency/me/bookings/${b._id}/${action}`, { note: note || undefined })
      toast('Updated'); reload()
    } catch (e) { toast(e.message, 'error') }
  }

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">{participants ? 'Confirmed participants' : 'Booking requests'}</h1>
        {!participants && <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-sand bg-white px-3 py-2 text-sm">
          <option value="">All</option>{Object.keys(BOOKING_STYLE).map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>}
      </div>
      {loading ? <p>Loading…</p> : !data?.length ? <p className="card p-6 text-ink/70">Nothing here yet.</p> : data.map((b) => (
        <div key={b._id} className="card p-4">
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{b.package?.title} · {b.seats} seat{b.seats > 1 ? 's' : ''} · {money(b.totalAmount)}</p>
              <p className="text-sm text-ink/70">{b.package?.departureDate && fmtDate(b.package.departureDate)} · {b.tourist?.name} · {b.phone}</p>
              <p className="text-sm">Travellers: {b.travellers?.map((t) => t.name + (t.age != null ? ` (${t.age})` : '')).join(', ')}</p>
              {b.note && <p className="text-sm italic">“{b.note}”</p>}
              {b.tripId && <p className="text-sm">Trip ID: <strong className="font-mono">{b.tripId}</strong></p>}
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className={`rounded px-2 py-0.5 text-xs ${BOOKING_STYLE[b.status]}`}>{label(b.status)}</span>
              <span className={`rounded px-2 py-0.5 text-xs ${PAY_STYLE[b.paymentStatus]}`}>{label(b.paymentStatus)}</span>
            </div>
          </div>
          <div className="mt-3 flex gap-4 text-sm">
            {b.status === 'requested' && <>
              <button className="text-primary" onClick={() => act(b, 'accept', 'Optional note to the tourist:')}>Accept</button>
              <button className="text-red-700" onClick={() => act(b, 'reject', 'Reason (optional):')}>Reject</button></>}
            {b.status === 'confirmed' && <button className="text-secondary" onClick={() => act(b, 'complete')}>Mark completed</button>}
            {['requested', 'accepted', 'confirmed'].includes(b.status) && b.paymentStatus !== 'pending_verification' && <button className="text-red-700" onClick={() => window.confirm('Cancel this booking?') && act(b, 'cancel', 'Reason for cancelling (optional):')}>Cancel</button>}
          </div>
        </div>
      ))}
      <Pagination meta={meta} onChange={setPage} />
    </div>
  )
}
