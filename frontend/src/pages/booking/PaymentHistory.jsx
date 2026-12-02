import { useState } from 'react'
import useFetch from '../../hooks/useFetch'
import Pagination from '../../components/ui/Pagination'
import { openPrivateFile } from '../../utils/files'
import { useToast } from '../../components/ui/Toast'
import { METHOD_LABEL, PAY_STYLE, label } from '../../constants/booking'
import { money } from '../../constants/accommodation'

export default function PaymentHistory() {
  const toast = useToast()
  const [page, setPage] = useState(1)
  const { data, meta, loading } = useFetch('/payments/mine', { page, limit: 15 })
  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-2xl">Payment history</h1>
      {loading ? <p>Loading…</p> : !data?.length ? <p className="card p-6 text-ink/70">No payments yet.</p> : data.map((p) => (
        <div key={p._id} className="card p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{money(p.amount)} · {METHOD_LABEL[p.method]}</p>
              <p className="text-sm text-ink/70">Txn {p.transactionRef} · {new Date(p.createdAt).toLocaleString()}</p>
              {p.reviewNote && <p className="text-sm italic">Note: {p.reviewNote}</p>}
            </div>
            <span className={`rounded px-2 py-0.5 text-xs ${PAY_STYLE[p.status]}`}>{label(p.status)}</span>
            <button className="text-sm text-secondary" onClick={() => openPrivateFile(`/payments/${p._id}/receipt`).catch((e) => toast(e.message, 'error'))}>View receipt</button>
          </div>
        </div>
      ))}
      <Pagination meta={meta} onChange={setPage} />
    </div>
  )
}
