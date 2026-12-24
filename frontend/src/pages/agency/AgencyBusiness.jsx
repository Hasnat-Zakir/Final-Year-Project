import { useRef, useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Button from '../../components/ui/Button'
import ResourceForm, { toFormValues, toPayload } from '../../components/cms/ResourceForm'
import { useToast } from '../../components/ui/Toast'
import { AGENCY_SERVICES } from '../../constants/agency'
import { STATUS_STYLE } from '../../constants/accommodation'
import { openPrivateFile } from '../../utils/files'

export const AGENCY_FIELDS = [
  { name: 'name', type: 'text', label: 'Agency name', required: true },
  { name: 'logo', type: 'image', label: 'Logo' },
  { name: 'summary', type: 'text', label: 'Short summary' },
  { name: 'description', type: 'html', label: 'About the agency (HTML)' },
  { name: 'services', type: 'multiselect', label: 'Services', options: AGENCY_SERVICES },
  { name: 'region', type: 'refselect', label: 'Based in', from: '/regions' },
  { name: 'address', type: 'text', label: 'Office address' },
  { name: 'licenseNumber', type: 'text', label: 'Tourism licence number' },
  { name: 'contact.phone', type: 'text', label: 'Phone' },
  { name: 'contact.whatsapp', type: 'text', label: 'WhatsApp' },
  { name: 'contact.email', type: 'text', label: 'Email' },
  { name: 'contact.website', type: 'text', label: 'Website (https://…)' },
]

function Documents({ agency, onChange }) {
  const toast = useToast()
  const fileRef = useRef()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  const upload = async (e) => {
    e.preventDefault()
    const file = fileRef.current.files[0]
    if (!file) return toast('Choose a file first', 'error')
    const fd = new FormData(); fd.append('file', file); fd.append('name', name)
    setBusy(true)
    try { await client.post('/agency/me/documents', fd); toast('Document uploaded'); setName(''); fileRef.current.value = ''; onChange() } catch (er) { toast(er.message, 'error') } finally { setBusy(false) }
  }
  const view = (d) => openPrivateFile(`/agency/me/documents/${d._id}`).catch((er) => toast(er.message, 'error'))
  const del = async (d) => {
    if (!window.confirm(`Delete "${d.name}"?`)) return
    try { await client.delete(`/agency/me/documents/${d._id}`); onChange() } catch (er) { toast(er.message, 'error') }
  }

  return (
    <section className="card p-4">
      <h2 className="text-lg">Verification documents</h2>
      <p className="mb-3 text-sm text-ink/70">Upload your tourism licence, business registration and owner ID (PDF or image, max 8 MB). Only you and administrators can see them.</p>
      <ul className="mb-3 space-y-2">
        {agency.documents.map((d) => (
          <li key={d._id} className="flex items-center gap-3 text-sm"><span className="flex-1">{d.name} <span className="text-ink/50">({(d.size / 1024).toFixed(0)} KB)</span></span>
            <button className="text-secondary" onClick={() => view(d)}>View</button><button className="text-red-700" onClick={() => del(d)}>Delete</button></li>
        ))}
        {!agency.documents.length && <li className="text-sm text-ink/60">No documents yet.</li>}
      </ul>
      <form onSubmit={upload} className="flex flex-wrap items-end gap-3">
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" aria-label="Document file" className="text-sm" />
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Label, e.g. Tourism licence" aria-label="Document label" className="rounded-lg border border-sand px-3 py-2 text-sm" />
        <Button type="submit" loading={busy}>Upload</Button>
      </form>
    </section>
  )
}

export default function AgencyBusiness() {
  const toast = useToast()
  const { data, loading, error, reload } = useFetch('/agency/me')
  const [values, setValues] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  if (loading) return <p>Loading…</p>
  const missing = error?.includes('Create your agency')
  if (error && !missing) return <p role="alert" className="text-red-700">{error}</p>
  const form = values || toFormValues(AGENCY_FIELDS, data)

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setErrors({})
    const body = toPayload(AGENCY_FIELDS, form, missing)
    try {
      if (missing) await client.post('/agency', body); else await client.patch('/agency/me', body)
      toast(missing ? 'Agency created. Upload your documents to get verified.' : 'Saved'); setValues(null); reload()
    } catch (er) { toast(er.message, 'error'); if (er.details) setErrors(Object.fromEntries(er.details.map((d) => [d.field, d.message]))) } finally { setSaving(false) }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl">{missing ? 'Create your agency profile' : 'Agency profile'}</h1>
      {!missing && (
        <div className="card p-4">
          <p>Verification: <span className={`rounded px-2 py-0.5 text-xs ${STATUS_STYLE[data.verification]}`}>{data.verification === 'approved' ? 'verified' : data.verification}</span></p>
          {data.verification === 'pending' && <p className="mt-1 text-sm text-ink/70">Waiting for an administrator to review your documents. You can prepare packages, but they cannot be published until you are verified.</p>}
          {data.verification === 'rejected' && <p className="mt-1 text-sm text-red-700">Rejected: {data.rejectionReason}. Update your profile or documents; saving resubmits it.</p>}
          {data.verification === 'approved' && <p className="mt-1 text-sm text-ink/70">Your agency is listed publicly and can publish packages.</p>}
        </div>
      )}
      <div className="card p-4">
        <ResourceForm resource="agency" fields={AGENCY_FIELDS} values={form} setValues={(fn) => setValues(typeof fn === 'function' ? fn(form) : fn)} errors={errors} onSubmit={save} submitting={saving} submitLabel={missing ? 'Create agency' : 'Save profile'} />
      </div>
      {!missing && <Documents agency={data} onChange={reload} />}
    </div>
  )
}
