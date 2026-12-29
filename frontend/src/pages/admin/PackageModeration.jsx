import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Pagination from '../../components/ui/Pagination'
import { useToast } from '../../components/ui/Toast'
import { money } from '../../constants/accommodation'
import Modal from '../../components/ui/Modal'
import ResourceForm, { toFormValues, toPayload } from '../../components/cms/ResourceForm'
import { PACKAGE_FIELDS } from '../agency/AgencyPackages'

const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '')

export default function PackageModeration() {
  const toast = useToast()
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [status, q])
  const { data, meta, loading, reload } = useFetch('/packages/manage', { status: status || undefined, q: q.trim() || undefined, page, limit: 15 })

  const [edit, setEdit] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const openEdit = async (p) => {
    try { setErrors({}); const rec = (await client.get(`/packages/${p._id}/admin`)).data; setEdit({ id: p._id, values: toFormValues(PACKAGE_FIELDS, rec) }) } catch (e) { toast(e.message, 'error') }
  }
  const save = async (e) => {
    e.preventDefault(); setSaving(true); setErrors({})
    try { await client.patch(`/packages/${edit.id}/admin`, toPayload(PACKAGE_FIELDS, edit.values, false)); toast('Package saved'); setEdit(null); reload() }
    catch (er) { toast(er.message, 'error'); if (er.details) setErrors(Object.fromEntries(er.details.map((d) => [d.field, d.message]))) } finally { setSaving(false) }
  }
  const run = async (fn, msg) => { try { await fn(); toast(msg); reload() } catch (e) { toast(e.message, 'error') } }

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">Tour packages</h1>
        <div className="flex gap-2">
          <input aria-label="Search packages" placeholder="Search title" value={q} onChange={(e) => setQ(e.target.value)} className="rounded-lg border border-sand bg-white px-3 py-2 text-sm" />
          <select aria-label="Filter" value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-sand bg-white px-3 py-2 text-sm">
            <option value="">All</option><option value="published">Published</option><option value="draft">Draft (hidden)</option></select>
        </div>
      </div>
      <p className="text-sm text-ink/70">Packages are created by agencies. Here you can see every package, edit it, hide or publish it, or delete it if nobody has booked.</p>
      {loading ? <p>Loading…</p> : !data?.length ? <p className="card p-6 text-ink/70">No packages found.</p> : data.map((p) => (
        <div key={p._id} className="card flex flex-wrap items-center gap-3 p-4">
          {p.images?.[0] && <img src={p.images[0]} alt="" className="h-16 w-24 rounded object-cover" />}
          <div className="min-w-0 flex-1">
            <p className="font-medium">{p.title} <span className={`ml-1 rounded px-2 py-0.5 text-xs ${p.status === 'published' ? 'bg-green-100 text-green-800' : 'bg-sand text-ink/70'}`}>{p.status === 'published' ? 'published' : 'draft'}</span></p>
            <p className="text-sm text-ink/70">{money(p.price)} · {day(p.departureDate)} to {day(p.returnDate)} · {p.maxCapacity - p.availableSeats} of {p.maxCapacity} seats booked</p>
            <p className="text-sm text-ink/70">Agency: {p.agency?.name || 'unknown'}{p.agency && p.agency.verification !== 'approved' ? ' (not verified)' : ''}</p>
          </div>
          <button className="text-sm text-secondary" onClick={() => openEdit(p)}>Edit</button>
          {p.status === 'published' && <Link className="text-sm text-primary" to={`/packages/${p.slug}`} target="_blank">View</Link>}
          {p.status === 'published'
            ? <button className="text-sm text-primary" onClick={() => run(() => client.patch(`/packages/${p._id}/status`, { status: 'draft' }), 'Package hidden from the website')}>Hide</button>
            : <button className="text-sm text-primary" onClick={() => run(() => client.patch(`/packages/${p._id}/status`, { status: 'published' }), 'Package published')}>Publish</button>}
          <button className="text-sm text-red-700" onClick={() => window.confirm(`Permanently delete "${p.title}"?`) && run(() => client.delete(`/packages/${p._id}/admin`), 'Deleted')}>Delete</button>
        </div>
      ))}
      <Pagination meta={meta} onChange={setPage} />
      <Modal open={!!edit} onClose={() => setEdit(null)} title="Edit package" wide>
        {edit && <ResourceForm resource="tours" fields={PACKAGE_FIELDS} values={edit.values} setValues={(fn) => setEdit((c) => ({ ...c, values: typeof fn === 'function' ? fn(c.values) : fn }))} errors={errors} onSubmit={save} submitting={saving} />}
      </Modal>
    </div>
  )
}
