import { useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import ResourceForm, { toFormValues, toPayload } from '../../components/cms/ResourceForm'
import { useToast } from '../../components/ui/Toast'
import { STATUS_STYLE, money, niceLabel } from '../../constants/accommodation'
import { PROPERTY_FIELDS, ROOM_FIELDS } from './forms'

const Chip = ({ s }) => <span className={`rounded px-2 py-0.5 text-xs ${STATUS_STYLE[s] || 'bg-sand'}`}>{s}</span>

function RoomsModal({ property, onClose, onChanged }) {
  const toast = useToast()
  const { data: rooms, reload } = useFetch(`/owner/properties/${property._id}/rooms`)
  const [edit, setEdit] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const open = (rec) => { setErrors({}); setEdit({ id: rec?._id, values: toFormValues(ROOM_FIELDS, rec) }) }
  const done = () => { reload(); onChanged() }
  const save = async (e) => {
    e.preventDefault(); setSaving(true); setErrors({})
    const body = toPayload(ROOM_FIELDS, edit.values, !edit.id)
    try {
      if (edit.id) await client.patch(`/owner/rooms/${edit.id}`, body); else await client.post(`/owner/properties/${property._id}/rooms`, body)
      toast('Room saved'); setEdit(null); done()
    } catch (er) { toast(er.message, 'error'); if (er.details) setErrors(Object.fromEntries(er.details.map((d) => [d.field, d.message]))) } finally { setSaving(false) }
  }
  const del = async (r) => {
    if (!window.confirm(`Delete room "${r.name}"?`)) return
    try { await client.delete(`/owner/rooms/${r._id}`); toast('Room deleted'); done() } catch (er) { toast(er.message, 'error') }
  }

  return (
    <Modal open onClose={onClose} title={`Rooms · ${property.name}`} wide>
      {edit ? (
        <>
          <ResourceForm resource="rooms" fields={ROOM_FIELDS} values={edit.values} setValues={(fn) => setEdit((c) => ({ ...c, values: typeof fn === 'function' ? fn(c.values) : fn }))} errors={errors} onSubmit={save} submitting={saving} />
          <button className="mt-3 text-sm text-secondary" onClick={() => setEdit(null)}>← Back to rooms</button>
        </>
      ) : (
        <div className="space-y-3">
          <Button onClick={() => open()}>Add room type</Button>
          {!rooms?.length && <p className="text-sm text-ink/60">No rooms yet. Add at least one so guests can book.</p>}
          {rooms?.map((r) => (
            <div key={r._id} className="card flex flex-wrap items-center gap-3 p-3">
              <div className="flex-1"><p className="font-medium">{r.name} {!r.active && <span className="text-xs text-ink/50">(inactive)</span>}</p>
                <p className="text-sm text-ink/70">{niceLabel(r.type)} · sleeps {r.capacity} · {r.totalUnits} room(s) · {money(r.pricePerNight)}/night</p></div>
              <button className="text-sm text-secondary" onClick={() => open(r)}>Edit</button>
              <button className="text-sm text-red-700" onClick={() => del(r)}>Delete</button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  )
}

export default function HotelProperties() {
  const toast = useToast()
  const { data, loading, reload } = useFetch('/owner/properties', { limit: 50 })
  const [edit, setEdit] = useState(null)
  const [rooms, setRooms] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const open = async (p) => {
    setErrors({})
    const rec = p ? (await client.get(`/owner/properties/${p._id}`)).data : undefined
    setEdit({ id: p?._id, values: toFormValues(PROPERTY_FIELDS, rec) })
  }
  const save = async (e) => {
    e.preventDefault(); setSaving(true); setErrors({})
    const body = toPayload(PROPERTY_FIELDS, edit.values, !edit.id)
    try {
      if (edit.id) await client.patch(`/owner/properties/${edit.id}`, body); else await client.post('/owner/properties', body)
      toast(edit.id ? 'Property saved' : 'Property created. It will go live once published and approved.'); setEdit(null); reload()
    } catch (er) { toast(er.message, 'error'); if (er.details) setErrors(Object.fromEntries(er.details.map((d) => [d.field, d.message]))) } finally { setSaving(false) }
  }
  const run = async (fn, msg) => { try { await fn(); toast(msg); reload() } catch (er) { toast(er.message, 'error') } }

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-2xl">My properties</h1><Button onClick={() => open()}>Add property</Button></div>
      <p className="text-sm text-ink/70">A property appears publicly when you have published it <em>and</em> an administrator has approved it.</p>
      {loading ? <p>Loading…</p> : !data?.length ? <p className="card p-6 text-ink/70">You have no properties yet.</p> : data.map((p) => (
        <div key={p._id} className="card p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-lg font-medium">{p.name}</p>
              <p className="text-sm text-ink/70">{niceLabel(p.type)} · {p.region?.name} · {p.priceFrom != null ? `from ${money(p.priceFrom)}` : 'no rooms yet'}</p>
              <div className="mt-1 flex gap-2"><Chip s={p.verification} /><Chip s={p.status === 'published' ? 'accepted' : 'cancelled'} /><span className="text-xs text-ink/60">{p.status}</span></div>
              {p.verification === 'rejected' && <p className="mt-1 text-sm text-red-700">Rejected: {p.rejectionReason} (editing resubmits it)</p>}
            </div>
            <button className="text-sm text-secondary" onClick={() => setRooms(p)}>Rooms</button>
            <button className="text-sm text-secondary" onClick={() => open(p)}>Edit</button>
            <button className="text-sm text-secondary" onClick={() => run(() => client.patch(`/owner/properties/${p._id}/publish`, { published: p.status !== 'published' }), p.status === 'published' ? 'Unpublished' : 'Published')}>{p.status === 'published' ? 'Unpublish' : 'Publish'}</button>
            <button className="text-sm text-red-700" onClick={() => window.confirm(`Delete "${p.name}"?`) && run(() => client.delete(`/owner/properties/${p._id}`), 'Deleted')}>Delete</button>
          </div>
        </div>
      ))}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit property' : 'New property'} wide>
        {edit && <ResourceForm resource="stays" fields={PROPERTY_FIELDS} values={edit.values} setValues={(fn) => setEdit((c) => ({ ...c, values: typeof fn === 'function' ? fn(c.values) : fn }))} errors={errors} onSubmit={save} submitting={saving} />}
      </Modal>
      {rooms && <RoomsModal property={rooms} onClose={() => setRooms(null)} onChanged={reload} />}
    </div>
  )
}
