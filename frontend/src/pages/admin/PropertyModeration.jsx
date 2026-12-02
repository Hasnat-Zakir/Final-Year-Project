import { useEffect, useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Pagination from '../../components/ui/Pagination'
import { useToast } from '../../components/ui/Toast'
import { STATUS_STYLE, money, niceLabel } from '../../constants/accommodation'

export default function PropertyModeration() {
  const toast = useToast()
  const [verification, setVerification] = useState('pending')
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [verification])
  const { data, meta, loading, reload } = useFetch('/properties/manage', { verification: verification || undefined, page, limit: 15 })

  const run = async (fn, msg) => { try { await fn(); toast(msg); reload() } catch (e) { toast(e.message, 'error') } }
  const reject = (p) => {
    const reason = window.prompt('Reason for rejection (shown to the owner):')
    if (reason?.trim()) run(() => client.patch(`/properties/${p._id}/verify`, { verification: 'rejected', reason }), 'Rejected')
  }

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">Property verification</h1>
        <select aria-label="Filter" value={verification} onChange={(e) => setVerification(e.target.value)} className="rounded-lg border border-sand bg-white px-3 py-2 text-sm">
          <option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="">All</option></select>
      </div>
      {loading ? <p>Loading…</p> : !data?.length ? <p className="card p-6 text-ink/70">No properties in this state.</p> : data.map((p) => (
        <div key={p._id} className="card flex flex-wrap items-center gap-3 p-4">
          {p.images?.[0] && <img src={p.images[0]} alt="" className="h-16 w-24 rounded object-cover" />}
          <div className="min-w-0 flex-1">
            <p className="font-medium">{p.name} <span className={`ml-1 rounded px-2 py-0.5 text-xs ${STATUS_STYLE[p.verification]}`}>{p.verification}</span></p>
            <p className="text-sm text-ink/70">{niceLabel(p.type)} · {p.region?.name} · {p.priceFrom != null ? `from ${money(p.priceFrom)}` : 'no rooms'} · {p.status}</p>
            <p className="text-sm text-ink/70">Owner: {p.owner?.name} ({p.owner?.email})</p>
            {p.verification === 'rejected' && <p className="text-sm text-red-700">Reason: {p.rejectionReason}</p>}
          </div>
          {p.verification !== 'approved' && <button className="text-sm text-primary" onClick={() => run(() => client.patch(`/properties/${p._id}/verify`, { verification: 'approved' }), 'Approved')}>Approve</button>}
          {p.verification !== 'rejected' && <button className="text-sm text-red-700" onClick={() => reject(p)}>Reject</button>}
          <button className="text-sm text-red-700" onClick={() => window.confirm(`Permanently delete "${p.name}"?`) && run(() => client.delete(`/properties/${p._id}/admin`), 'Deleted')}>Delete</button>
        </div>
      ))}
      <Pagination meta={meta} onChange={setPage} />
    </div>
  )
}
