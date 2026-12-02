import { useEffect, useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Pagination from '../../components/ui/Pagination'
import { useToast } from '../../components/ui/Toast'
import { STATUS_STYLE } from '../../constants/accommodation'
import { openPrivateFile } from '../../utils/files'

export default function AgencyVerification() {
  const toast = useToast()
  const [verification, setVerification] = useState('pending')
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [verification])
  const { data, meta, loading, reload } = useFetch('/agencies/manage', { verification: verification || undefined, page, limit: 15 })

  const run = async (fn, msg) => { try { await fn(); toast(msg); reload() } catch (e) { toast(e.message, 'error') } }
  const reject = (a) => {
    const reason = window.prompt('Reason for rejection (shown to the agency):')
    if (reason?.trim()) run(() => client.patch(`/agencies/${a._id}/verify`, { verification: 'rejected', reason }), 'Rejected')
  }

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">Agency verification</h1>
        <select aria-label="Filter" value={verification} onChange={(e) => setVerification(e.target.value)} className="rounded-lg border border-sand bg-white px-3 py-2 text-sm">
          <option value="pending">Pending</option><option value="approved">Verified</option><option value="rejected">Rejected</option><option value="">All</option></select>
      </div>
      {loading ? <p>Loading…</p> : !data?.length ? <p className="card p-6 text-ink/70">No agencies in this state.</p> : data.map((a) => (
        <div key={a._id} className="card p-4">
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{a.name} <span className={`ml-1 rounded px-2 py-0.5 text-xs ${STATUS_STYLE[a.verification]}`}>{a.verification === 'approved' ? 'verified' : a.verification}</span></p>
              <p className="text-sm text-ink/70">Owner: {a.owner?.name} ({a.owner?.email}{a.owner?.phone ? `, ${a.owner.phone}` : ''})</p>
              <p className="text-sm text-ink/70">Licence no.: {a.licenseNumber || '—'} · {a.contact?.phone || 'no phone'}</p>
              {a.verification === 'rejected' && <p className="text-sm text-red-700">Reason: {a.rejectionReason}</p>}
              <p className="mt-2 text-sm font-medium">Documents</p>
              <ul className="text-sm">{a.documents.map((d) => (
                <li key={d._id}>{d.name} <button className="ml-2 text-secondary" onClick={() => openPrivateFile(`/agencies/${a._id}/documents/${d._id}`).catch((e) => toast(e.message, 'error'))}>View</button></li>))}
                {!a.documents.length && <li className="text-ink/60">None uploaded</li>}</ul>
            </div>
            <div className="flex gap-3 text-sm">
              {a.verification !== 'approved' && <button className="text-primary" onClick={() => run(() => client.patch(`/agencies/${a._id}/verify`, { verification: 'approved' }), 'Agency verified')}>Approve</button>}
              {a.verification !== 'rejected' && <button className="text-red-700" onClick={() => reject(a)}>Reject</button>}
            </div>
          </div>
        </div>
      ))}
      <Pagination meta={meta} onChange={setPage} />
    </div>
  )
}
