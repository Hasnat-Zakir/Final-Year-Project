import { useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import ResourceForm, { toFormValues, toPayload } from './ResourceForm'
import { useToast } from '../ui/Toast'

// Simple list + modal form for an owner-scoped collection (guides, vehicles...).
// describe(rec) -> { title, detail }.
export default function OwnerCrud({ title, singular, endpoint, fields, describe }) {
  const toast = useToast()
  const { data, loading, reload } = useFetch(endpoint)
  const [edit, setEdit] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const open = (rec) => { setErrors({}); setEdit({ id: rec?._id, values: toFormValues(fields, rec) }) }
  const save = async (e) => {
    e.preventDefault(); setSaving(true); setErrors({})
    const body = toPayload(fields, edit.values, !edit.id)
    try {
      if (edit.id) await client.patch(`${endpoint}/${edit.id}`, body); else await client.post(endpoint, body)
      toast('Saved'); setEdit(null); reload()
    } catch (er) { toast(er.message, 'error'); if (er.details) setErrors(Object.fromEntries(er.details.map((d) => [d.field, d.message]))) } finally { setSaving(false) }
  }
  const del = async (rec) => {
    if (!window.confirm('Delete this entry?')) return
    try { await client.delete(`${endpoint}/${rec._id}`); toast('Deleted'); reload() } catch (er) { toast(er.message, 'error') }
  }

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-2xl">{title}</h1><Button onClick={() => open()}>Add {singular}</Button></div>
      {loading ? <p>Loading…</p> : !data?.length ? <p className="card p-6 text-ink/70">Nothing added yet.</p> : data.map((r) => {
        const d = describe(r)
        return (
          <div key={r._id} className="card flex flex-wrap items-center gap-3 p-4">
            <div className="min-w-0 flex-1"><p className="font-medium">{d.title} {!r.active && <span className="text-xs text-ink/50">(inactive)</span>}</p><p className="text-sm text-ink/70">{d.detail}</p></div>
            <button className="text-sm text-secondary" onClick={() => open(r)}>Edit</button>
            <button className="text-sm text-red-700" onClick={() => del(r)}>Delete</button>
          </div>
        )
      })}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? `Edit ${singular}` : `New ${singular}`}>
        {edit && <ResourceForm fields={fields} values={edit.values} setValues={(fn) => setEdit((c) => ({ ...c, values: typeof fn === 'function' ? fn(c.values) : fn }))} errors={errors} onSubmit={save} submitting={saving} />}
      </Modal>
    </div>
  )
}
