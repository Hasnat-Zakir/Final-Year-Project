import { useEffect, useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Pagination from '../../components/ui/Pagination'
import Skeleton from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/Toast'

const TABS = [['new', 'New'], ['read', 'Read'], ['replied', 'Replied'], ['archived', 'Archived']]
const TONE = { new: 'bg-red-100 text-red-800', read: 'bg-amber-100 text-amber-800', replied: 'bg-green-100 text-green-800', archived: 'bg-gray-200 text-gray-700' }
const waNumber = (p) => { const d = String(p || '').replace(/\D/g, ''); return d.startsWith('0') ? `92${d.slice(1)}` : d }

// Messages sent by website visitors through the "Message us" box.
export default function Messages() {
  const toast = useToast()
  const [status, setStatus] = useState('new')
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [status])
  const { data, meta, loading, error, reload } = useFetch('/contact-messages', { status, page, limit: 10 })
  const set = async (m, s) => { try { await client.patch(`/contact-messages/${m._id}`, { status: s }); reload() } catch (e) { toast(e.message, 'error') } }
  const del = async (m) => { if (!window.confirm('Delete this message for good?')) return; try { await client.delete(`/contact-messages/${m._id}`); toast('Deleted'); reload() } catch (e) { toast(e.message, 'error') } }
  const act = 'rounded-full border border-sand px-3 py-1 text-xs font-semibold hover:border-primary'

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">Messages {meta?.unread > 0 && <span className="ml-1 rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">{meta.unread} new</span>}</h1>
        <div role="tablist" className="flex gap-1">{TABS.map(([v, l]) => (
          <button key={v} role="tab" aria-selected={status === v} onClick={() => setStatus(v)} className={`rounded-full px-3 py-1.5 text-sm ${status === v ? 'bg-primary text-white' : 'bg-white hover:bg-sand/60'}`}>{l}</button>))}</div>
      </div>
      {loading ? <Skeleton className="h-32 w-full" /> : error ? <p role="alert" className="text-red-700">{error}</p> : !data?.length
        ? <p className="card p-6 text-ink/70">No {status} messages.</p>
        : data.map((m) => (
          <article key={m._id} className="card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-primary">{m.name}</p>
                <p className="text-sm text-ink/70">
                  {m.email && <a className="text-secondary underline" href={`mailto:${m.email}`}>{m.email}</a>}
                  {m.email && m.phone && ' · '}
                  {m.phone && <><a className="text-secondary underline" href={`tel:${m.phone}`}>{m.phone}</a> · <a className="text-secondary underline" href={`https://wa.me/${waNumber(m.phone)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></>}
                </p>
                <p className="text-xs text-ink/50">{new Date(m.createdAt).toLocaleString()}{m.page ? ` · sent from ${m.page}` : ''}{m.user ? ' · logged-in user' : ''}</p>
              </div>
              <span className={`rounded px-2 py-0.5 text-xs font-semibold ${TONE[m.status]}`}>{m.status}</span>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm">{m.message}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {m.email && <a className={act} href={`mailto:${m.email}?subject=${encodeURIComponent('Re: your message to us')}&body=${encodeURIComponent(`Hello ${m.name},\n\n`)}`} onClick={() => set(m, 'replied')}>Reply by email</a>}
              {m.status === 'new' && <button className={act} onClick={() => set(m, 'read')}>Mark read</button>}
              {m.status !== 'replied' && <button className={act} onClick={() => set(m, 'replied')}>Mark replied</button>}
              {m.status !== 'archived' ? <button className={act} onClick={() => set(m, 'archived')}>Archive</button> : <button className={act} onClick={() => set(m, 'read')}>Restore</button>}
              <button className={`${act} !text-red-700`} onClick={() => del(m)}>Delete</button>
            </div>
          </article>))}
      <Pagination meta={meta} onChange={setPage} />
    </div>
  )
}
