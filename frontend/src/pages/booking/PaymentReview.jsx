import { useEffect, useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Pagination from '../../components/ui/Pagination'
import { useToast } from '../../components/ui/Toast'
import { openPrivateFile } from '../../utils/files'
import { METHOD_LABEL, PAY_STYLE, label } from '../../constants/booking'
import { money } from '../../constants/accommodation'

function Totals({ tick }) {
  const { data: report } = useFetch('/payments/report', { t: tick })
  if (!report) return null
  return <div className="grid gap-3 sm:grid-cols-4">{Object.entries(report.byStatus).map(([s, v]) => (
    <div key={s} className="card p-3"><p className="text-xs uppercase text-ink/60">{label(s)}</p><p className="text-lg">{money(v.amount)}</p><p className="text-xs text-ink/60">{v.count} payment(s)</p></div>))}</div>
}

// scope="agency": payments for the agency's tours. scope="admin": all payments + totals (payment:verify:any).
export default function PaymentReview({ scope }) {
  const toast = useToast()
  const admin = scope === 'admin'
  const [status, setStatus] = useState('pending_verification')
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [status])
  const { data, meta, loading, reload } = useFetch(admin ? '/payments/manage' : '/agency/me/payments', { status: status || undefined, page, limit: 15 })
  const [tick, setTick] = useState(0)

  const run = async (fn, msg) => { try { await fn(); toast(msg); reload(); setTick((n) => n + 1) } catch (e) { toast(e.message, 'error') } }
  const reject = (p) => { const reason = window.prompt('Reason for rejecting (shown to the tourist):'); if (reason?.trim()) run(() => client.patch(`/payments/${p._id}/reject`, { reason }), 'Rejected') }
  const refund = (p) => { const note = window.prompt('Confirm you have actually returned the money. Note (e.g. refund transaction ID):'); if (note !== null) run(() => client.patch(`/payments/${p._id}/refund`, { note }), 'Marked refunded') }

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">{admin ? 'All payments' : 'Payment verification'}</h1>
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-sand bg-white px-3 py-2 text-sm">
          <option value="pending_verification">Pending verification</option><option value="verified">Verified</option><option value="rejected">Rejected</option><option value="refunded">Refunded</option><option value="">All</option></select>
      </div>
      {admin && <Totals tick={tick} />}
      <p className="text-sm text-ink/70">Check the money has arrived in your account and the amount and transaction ID match before verifying. Nothing is verified automatically.</p>
      {loading ? <p>Loading…</p> : !data?.length ? <p className="card p-6 text-ink/70">No payments in this state.</p> : data.map((p) => (
        <div key={p._id} className="card p-4">
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{money(p.amount)} · {METHOD_LABEL[p.method]} · Txn <span className="font-mono">{p.transactionRef}</span></p>
              <p className="text-sm text-ink/70">{p.tourist?.name} ({p.tourist?.email}) · {p.booking?.package?.title || ''} · {new Date(p.createdAt).toLocaleString()}</p>
              {p.reviewNote && <p className="text-sm italic">Note: {p.reviewNote}</p>}
              <details className="mt-1 text-xs text-ink/60"><summary>History</summary>{p.history?.map((h, i) => <p key={i}>{new Date(h.at).toLocaleString()} — {label(h.status)}{h.note ? `: ${h.note}` : ''}</p>)}</details>
            </div>
            <span className={`rounded px-2 py-0.5 text-xs ${PAY_STYLE[p.status]}`}>{label(p.status)}</span>
          </div>
          <div className="mt-3 flex gap-4 text-sm">
            <button className="text-secondary" onClick={() => openPrivateFile(`/payments/${p._id}/receipt`).catch((e) => toast(e.message, 'error'))}>View receipt</button>
            {p.status === 'pending_verification' && <>
              <button className="text-primary" onClick={() => run(() => client.patch(`/payments/${p._id}/verify`, {}), 'Verified. Booking confirmed.')}>Verify</button>
              <button className="text-red-700" onClick={() => reject(p)}>Reject</button></>}
            {p.status === 'verified' && p.booking?.status === 'cancelled' && <button className="text-purple-700" onClick={() => refund(p)}>Mark refunded</button>}
          </div>
        </div>
      ))}
      <Pagination meta={meta} onChange={setPage} />
    </div>
  )
}
