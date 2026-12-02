import { useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Pagination from '../../components/ui/Pagination'
import { useToast } from '../../components/ui/Toast'
import { Stars } from '../../components/engage/Reviews'

export default function ReviewModeration() {
  const toast = useToast()
  const [status, setStatus] = useState('published')
  const [page, setPage] = useState(1)
  const { data, meta, loading, reload } = useFetch('/reviews/manage', { status: status || undefined, page, limit: 15 })
  const set = async (r, next) => {
    let reason
    if (next === 'hidden') { reason = window.prompt('Reason for hiding (internal):', ''); if (reason === null) return }
    try { await client.patch(`/reviews/${r._id}/moderate`, { status: next, reason }); toast('Updated'); reload() } catch (e) { toast(e.message, 'error') }
  }
  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl">Review moderation</h1>
        <select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} className="rounded-lg border border-sand bg-white px-3 py-2 text-sm">
          <option value="published">Published</option><option value="hidden">Hidden</option><option value="">All</option></select></div>
      {loading ? <p>Loading…</p> : !data?.length ? <p className="card p-6 text-ink/70">No reviews.</p> : data.map((r) => (
        <div key={r._id} className="card p-4">
          <p><Stars value={r.rating} /> <span className="ml-2 text-sm">{r.author?.name} ({r.author?.email}) · {r.targetType}</span> <span className="ml-2 text-xs text-ink/50">{new Date(r.createdAt).toLocaleDateString()}</span></p>
          {r.comment && <p className="mt-1 text-sm">{r.comment}</p>}
          {r.moderationNote && <p className="text-xs text-red-700">Hidden: {r.moderationNote}</p>}
          <div className="mt-2 text-sm">{r.status === 'published' ? <button className="text-red-700" onClick={() => set(r, 'hidden')}>Hide</button> : <button className="text-primary" onClick={() => set(r, 'published')}>Restore</button>}</div>
        </div>))}
      <Pagination meta={meta} onChange={setPage} />
    </div>
  )
}
