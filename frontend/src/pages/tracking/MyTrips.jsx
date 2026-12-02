import { Link } from 'react-router-dom'
import useFetch from '../../hooks/useFetch'
import { fmtDate } from '../../constants/accommodation'

export default function MyTrips() {
  const { data, loading } = useFetch('/trips/mine')
  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-2xl">My trips</h1>
      {loading ? <p>Loading…</p> : !data?.length ? <p className="card p-6 text-ink/70">Trips appear here once your payment is verified and your booking is confirmed.</p> : data.map((t) => (
        <div key={t.tripId} className="card flex flex-wrap items-center gap-3 p-4">
          <div className="min-w-0 flex-1">
            <p className="font-medium">{t.package?.title}</p>
            <p className="text-sm text-ink/70">{t.package?.departureDate && fmtDate(t.package.departureDate)} → {t.package?.returnDate && fmtDate(t.package.returnDate)} · Trip ID <strong className="font-mono">{t.tripId}</strong> · {t.status}</p>
            <p className="text-sm text-ink/70">Guides: {t.guides.map((g) => `${g.name}${g.phone ? ` (${g.phone})` : ''}`).join(', ') || 'to be announced'}</p>
          </div>
          <Link to={`/dashboard/trips/${t.tripId}`} className="text-sm text-primary">Live trip</Link>
        </div>
      ))}
    </div>
  )
}
