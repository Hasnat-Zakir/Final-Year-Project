import { useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Pagination from '../../components/ui/Pagination'
import { useToast } from '../../components/ui/Toast'

const STYLE = { open: 'bg-red-100 text-red-800', acknowledged: 'bg-amber-100 text-amber-800', resolved: 'bg-green-100 text-green-800' }

export default function AgencySos() {
  const toast = useToast()
  const [status, setStatus] = useState('open')
  const [page, setPage] = useState(1)
  const { data, meta, loading, reload } = useFetch('/agency/me/sos', { status: status || undefined, page, limit: 15 })
  const act = async (a, action) => { try { await client.patch(`/sos/${a._id}/${action}`); toast('Updated'); reload() } catch (e) { toast(e.message, 'error') } }
  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl">SOS alerts</h1>
        <select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} className="rounded-lg border border-sand bg-white px-3 py-2 text-sm">
          <option value="open">Open</option><option value="acknowledged">Acknowledged</option><option value="resolved">Resolved</option><option value="">All</option></select></div>
      {loading ? <p>Loading…</p> : !data?.length ? <p className="card p-6 text-ink/70">No alerts.</p> : data.map((a) => (
        <div key={a._id} className="card p-4">
          <div className="flex flex-wrap items-start gap-3"><div className="min-w-0 flex-1">
            <p className="font-medium">{a.user?.name} · <span className="font-mono text-sm">{a.trip?.tripId}</span></p>
            <p className="text-sm">Phone: {a.user?.phone ? <a className="text-secondary" href={`tel:${a.user.phone}`}>{a.user.phone}</a> : 'not provided'} · {new Date(a.createdAt).toLocaleString()}</p>
            {a.message && <p className="mt-1 text-sm italic">“{a.message}”</p>}
            {a.lat != null && <p className="text-sm">Location: <a className="text-secondary underline" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${a.lat}&mlon=${a.lng}#map=14/${a.lat}/${a.lng}`}>{a.lat.toFixed(4)}, {a.lng.toFixed(4)}</a></p>}</div>
            <span className={`rounded px-2 py-0.5 text-xs ${STYLE[a.status]}`}>{a.status}</span></div>
          <div className="mt-3 flex gap-4 text-sm">
            {a.status === 'open' && <button className="text-primary" onClick={() => act(a, 'acknowledge')}>Acknowledge</button>}
            {a.status !== 'resolved' && <button className="text-secondary" onClick={() => act(a, 'resolve')}>Mark resolved</button>}</div>
        </div>))}
      <Pagination meta={meta} onChange={setPage} />
    </div>
  )
}
