import { Link } from 'react-router-dom'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../components/ui/Toast'
import { money } from '../../constants/accommodation'
import DashboardHome from '../DashboardHome'

const Stat = ({ label, value, to }) => {
  const body = <><p className="text-xs uppercase text-ink/60">{label}</p><p className="text-2xl">{value}</p></>
  return to ? <Link to={to} className="card block p-4 hover:ring-2 hover:ring-secondary">{body}</Link> : <div className="card p-4">{body}</div>
}

// Dependency-free bar chart (accessible table fallback below the chart).
function Bars({ title, data, format = (v) => v }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <figure className="card p-4">
      <figcaption className="mb-2 text-sm font-medium">{title}</figcaption>
      <svg viewBox={`0 0 ${data.length * 10} 60`} className="h-32 w-full" role="img" aria-label={title} preserveAspectRatio="none">
        {data.map((d, i) => <rect key={d.date} x={i * 10 + 1} width="8" y={58 - (d.value / max) * 56} height={(d.value / max) * 56 + 0.5} className="fill-secondary"><title>{`${d.date}: ${format(d.value)}`}</title></rect>)}
      </svg>
      <div className="mt-1 flex justify-between text-xs text-ink/60"><span>{data[0]?.date}</span><span>{data.at(-1)?.date}</span></div>
    </figure>
  )
}

function Reports() {
  const { can } = useAuth()
  const toast = useToast()
  const download = async (name) => {
    try {
      const blob = await client.get(`/admin/reports/${name}.csv`, { responseType: 'blob' })
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${name}.csv`; a.click(); URL.revokeObjectURL(a.href)
    } catch (e) { toast(e.message, 'error') }
  }
  return (
    <section className="card p-4"><h2 className="mb-2 text-lg">Reports (CSV)</h2>
      <div className="flex flex-wrap gap-3 text-sm">
        {can('report:read') && <button className="rounded-lg border border-sand px-3 py-2" onClick={() => download('bookings')}>Download bookings</button>}
        {can('payment:verify:any') && <button className="rounded-lg border border-sand px-3 py-2" onClick={() => download('payments')}>Download payments</button>}</div></section>
  )
}

export default function AdminOverview({ blurb }) {
  const { can } = useAuth()
  const allowed = can('report:read')
  const { data: s, loading, error } = useFetch(allowed ? '/admin/stats' : null)
  if (!allowed) return <DashboardHome blurb={blurb} />
  if (loading) return <p>Loading…</p>
  if (error) return <p role="alert" className="text-red-700">{error}</p>
  const q = s.queues
  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="text-2xl">Overview</h1>
      <section aria-label="Needs attention" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="Trip bookings to confirm" value={q.pendingTripBookings ?? 0} to="/admin/trip-bookings" />
        <Stat label="New messages" value={q.newMessages ?? 0} to="/admin/messages" />
        <Stat label="Payments to verify" value={q.pendingPayments} to="/admin/payments" />
        <Stat label="Properties pending" value={q.pendingProperties} to="/admin/properties" />
        <Stat label="Agencies pending" value={q.pendingAgencies} to="/admin/agencies" />
        <Stat label="Open SOS alerts" value={q.openSos} />
        <Stat label="Hidden reviews" value={q.hiddenReviews} to="/admin/reviews" />
      </section>
      <section aria-label="Key numbers" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Verified revenue" value={money(s.payments.verifiedRevenue)} />
        <Stat label="Users" value={`${s.users.total} (+${s.users.newLast30Days} in 30d)`} />
        <Stat label="Tour bookings" value={Object.values(s.tourBookings).reduce((a, b) => a + b, 0)} />
        <Stat label="Published destinations" value={s.content.destinations} />
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <Bars title="Tour bookings per day (30 days)" data={s.series.bookingsPerDay} />
        <Bars title="Verified revenue per day (30 days)" data={s.series.revenuePerDay} format={money} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-4"><h2 className="mb-2 text-lg">Top tours</h2>
          {!s.topPackages.length ? <p className="text-sm text-ink/60">No confirmed bookings yet.</p> : <ol className="space-y-1 text-sm">{s.topPackages.map((p) => <li key={p._id} className="flex justify-between"><span>{p.title}</span><span>{p.bookings} booking(s), {p.seats} seat(s)</span></li>)}</ol>}</section>
        <section className="card p-4"><h2 className="mb-2 text-lg">Users by role</h2>
          <ul className="space-y-1 text-sm">{Object.entries(s.users.byRole).map(([r, n]) => <li key={r} className="flex justify-between"><span>{r.replace('_', ' ')}</span><span>{n}</span></li>)}</ul></section>
      </div>
      <Reports />
      <p className="text-xs text-ink/50">Updated {new Date(s.generatedAt).toLocaleTimeString()} · API reference: <a className="underline" href="/api/v1/docs/" target="_blank" rel="noreferrer">/api/v1/docs</a></p>
    </div>
  )
}
