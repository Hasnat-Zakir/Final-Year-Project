import { useState } from 'react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Pagination from '../../components/ui/Pagination'
import { useToast } from '../../components/ui/Toast'
import { BOOKING_STYLE, PAY_STYLE, label } from '../../constants/booking'
import { fmtDate, money } from '../../constants/accommodation'
import PaymentBox from './PaymentBox'

export default function MyBookings() {
  const toast = useToast()
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(null)
  const { data, meta, loading, reload } = useFetch('/bookings/mine', { page, limit: 10 })

  const cancel = async (b) => {
    if (!window.confirm('Cancel this booking?')) return
    try { await client.patch(`/bookings/${b._id}/cancel`, {}); toast('Booking cancelled'); reload() } catch (e) { toast(e.message, 'error') }
  }

  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-2xl">My tour bookings</h1>
      {loading ? <p>Loading…</p> : !data?.length ? <p className="card p-6 text-ink/70">No bookings yet. <Link to="/packages" className="text-secondary underline">Browse tours</Link>.</p> : data.map((b) => (
        <div key={b._id} className="card p-4">
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{b.package?.title}</p>
              <p className="text-sm text-ink/70">{b.agency?.name} · {b.package?.departureDate && fmtDate(b.package.departureDate)} · {b.seats} seat{b.seats > 1 ? 's' : ''} · {money(b.totalAmount)}</p>
              {b.tripId && <p className="mt-1 text-sm">Trip ID: <strong className="font-mono">{b.tripId}</strong></p>}
              {b.agencyNote && <p className="mt-1 text-sm italic">Agency: {b.agencyNote}</p>}
              {b.status === 'accepted' && b.paymentDeadline && b.paymentStatus !== 'pending_verification' && <p className="mt-1 text-sm text-amber-800">Pay before {new Date(b.paymentDeadline).toLocaleString()} or your seats are released.</p>}
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className={`rounded px-2 py-0.5 text-xs ${BOOKING_STYLE[b.status]}`}>{label(b.status)}</span>
              <span className={`rounded px-2 py-0.5 text-xs ${PAY_STYLE[b.paymentStatus]}`}>{label(b.paymentStatus)}</span>
            </div>
          </div>
          <div className="mt-3 flex gap-4 text-sm">
            {b.status === 'accepted' && ['unpaid', 'rejected'].includes(b.paymentStatus) && <button className="text-primary" onClick={() => setOpen(open === b._id ? null : b._id)}>{b.paymentStatus === 'rejected' ? 'Resubmit payment' : 'Pay now'}</button>}
            {['requested', 'accepted', 'confirmed'].includes(b.status) && b.paymentStatus !== 'pending_verification' && <button className="text-red-700" onClick={() => cancel(b)}>Cancel</button>}
          </div>
          {open === b._id && <PaymentBox booking={b} onDone={() => { setOpen(null); reload() }} />}
        </div>
      ))}
      <Pagination meta={meta} onChange={setPage} />
    </div>
  )
}
