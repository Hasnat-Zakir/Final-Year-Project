import { useEffect, useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Pagination from '../../components/ui/Pagination'
import { useToast } from '../../components/ui/Toast'
import { STATUS_STYLE, fmtDate, money } from '../../constants/accommodation'

// mode="owner": property owner handling requests. mode="guest": tourist's own stay requests.
export default function RoomBookings({ mode }) {
  const toast = useToast()
  const owner = mode === 'owner'
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [status])
  const { data, meta, loading, reload } = useFetch(owner ? '/owner/room-bookings' : '/room-bookings/mine', { status: status || undefined, page, limit: 15 })

  const act = async (b, action, ask) => {
    let note
    if (ask) { note = window.prompt(ask, ''); if (note === null) return }
    try { await client.patch(`${owner && action !== 'cancel' ? '/owner' : ''}/room-bookings/${b._id}/${action}`, { note: note || undefined }); toast('Updated'); reload() } catch (er) { toast(er.message, 'error') }
  }

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">{owner ? 'Booking requests' : 'My stay requests'}</h1>
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-sand bg-white px-3 py-2 text-sm">
          <option value="">All</option>{['requested', 'accepted', 'rejected', 'cancelled'].map((s) => <option key={s}>{s}</option>)}</select>
      </div>
      {loading ? <p>Loading…</p> : !data?.length ? <p className="card p-6 text-ink/70">Nothing here yet.</p> : data.map((b) => (
        <div key={b._id} className="card p-4">
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{b.property?.name} · {b.room?.name} × {b.units}</p>
              <p className="text-sm">{fmtDate(b.checkIn)} → {fmtDate(b.checkOut)} ({b.nights} night{b.nights > 1 ? 's' : ''}) · {b.guests} guest{b.guests > 1 ? 's' : ''} · {money(b.totalPrice)}</p>
              {owner && <p className="text-sm text-ink/70">Guest: {b.guest?.name} · {b.phone || b.guest?.phone || b.guest?.email}</p>}
              {b.guestNote && <p className="mt-1 text-sm italic">“{b.guestNote}”</p>}
              {b.ownerNote && <p className="mt-1 text-sm text-ink/70">Owner note: {b.ownerNote}</p>}
            </div>
            <span className={`rounded px-2 py-0.5 text-xs ${STATUS_STYLE[b.status]}`}>{b.status}</span>
          </div>
          <div className="mt-3 flex gap-4 text-sm">
            {owner && b.status === 'requested' && <>
              <button className="text-primary" onClick={() => act(b, 'accept', 'Optional note to the guest:')}>Accept</button>
              <button className="text-red-700" onClick={() => act(b, 'reject', 'Reason (optional):')}>Reject</button></>}
            {['requested', 'accepted'].includes(b.status) && <button className="text-red-700" onClick={() => window.confirm('Cancel this booking?') && act(b, 'cancel')}>Cancel</button>}
          </div>
        </div>
      ))}
      <Pagination meta={meta} onChange={setPage} />
    </div>
  )
}
