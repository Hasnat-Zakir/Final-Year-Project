import { useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import ResourceForm, { toFormValues, toPayload } from '../../components/cms/ResourceForm'
import { useToast } from '../../components/ui/Toast'
import { fmtDate, money } from '../../constants/accommodation'

export const PACKAGE_FIELDS = [

  { name: 'title', type: 'text', label: 'Package title', required: true },
  { name: 'summary', type: 'text', label: 'Short summary' },
  { name: 'description', type: 'html', label: 'Description (HTML)' },
  { name: 'images', type: 'images', label: 'Photos (first is the cover)' },
  { name: 'price', type: 'number', label: 'Price per person (PKR)', required: true },
  { name: 'departureDate', type: 'date', label: 'Departure date', required: true },
  { name: 'returnDate', type: 'date', label: 'Return date', required: true },
  { name: 'maxCapacity', type: 'number', label: 'Maximum travellers', default: 10, required: true },
  { name: 'destinations', type: 'refmulti', label: 'Destinations visited', from: '/destinations' },
  { name: 'included', type: 'lines', label: 'Included services' },
  { name: 'excluded', type: 'lines', label: 'Not included' },
  { name: 'itinerary', type: 'itinerary', label: 'Itinerary' },
]

const FIELDS = PACKAGE_FIELDS

export default function AgencyPackages() {
  const toast = useToast()
  const { data, loading, error, reload } = useFetch('/agency/me/packages', { limit: 50 })
  const [edit, setEdit] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const open = async (p) => {
    setErrors({})
    const rec = p ? (await client.get(`/agency/me/packages/${p._id}`)).data : undefined
    setEdit({ id: p?._id, values: toFormValues(FIELDS, rec) })
  }
  const save = async (e) => {
    e.preventDefault(); setSaving(true); setErrors({})
    const body = toPayload(FIELDS, edit.values, !edit.id)
    try {
      if (edit.id) await client.patch(`/agency/me/packages/${edit.id}`, body); else await client.post('/agency/me/packages', body)
      toast('Package saved'); setEdit(null); reload()
    } catch (er) { toast(er.message, 'error'); if (er.details) setErrors(Object.fromEntries(er.details.map((d) => [d.field, d.message]))) } finally { setSaving(false) }
  }
  const run = async (fn, msg) => { try { await fn(); toast(msg); reload() } catch (er) { toast(er.message, 'error') } }

  if (error?.includes('Create your agency')) return <p>Create your agency profile first (Agency profile page).</p>
  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-2xl">Tour packages</h1><Button onClick={() => open()}>New package</Button></div>
      {loading ? <p>Loading…</p> : !data?.length ? <p className="card p-6 text-ink/70">No packages yet.</p> : data.map((p) => (
        <div key={p._id} className="card flex flex-wrap items-center gap-3 p-4">
          <div className="min-w-0 flex-1">
            <p className="font-medium">{p.title} <span className={`ml-1 rounded px-2 py-0.5 text-xs ${p.status === 'published' ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'}`}>{p.status}</span></p>
            <p className="text-sm text-ink/70">{fmtDate(p.departureDate)} → {fmtDate(p.returnDate)} · {p.durationDays} days · {money(p.price)} · seats {p.availableSeats}/{p.maxCapacity}</p>
          </div>
          <button className="text-sm text-secondary" onClick={() => open(p)}>Edit</button>
          <button className="text-sm text-secondary" onClick={() => run(() => client.patch(`/agency/me/packages/${p._id}/publish`, { published: p.status !== 'published' }), p.status === 'published' ? 'Unpublished' : 'Published')}>{p.status === 'published' ? 'Unpublish' : 'Publish'}</button>
          <button className="text-sm text-red-700" onClick={() => window.confirm(`Delete "${p.title}"?`) && run(() => client.delete(`/agency/me/packages/${p._id}`), 'Deleted')}>Delete</button>
        </div>
      ))}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit package' : 'New package'} wide>
        {edit && <ResourceForm resource="tours" fields={FIELDS} values={edit.values} setValues={(fn) => setEdit((c) => ({ ...c, values: typeof fn === 'function' ? fn(c.values) : fn }))} errors={errors} onSubmit={save} submitting={saving} />}
      </Modal>
    </div>
  )
}
