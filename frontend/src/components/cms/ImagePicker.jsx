import { useRef, useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import { useToast } from '../ui/Toast'

export function UploadForm({ onUploaded, defaultCategory = 'general' }) {
  const toast = useToast()
  const fileRef = useRef()
  const [alt, setAlt] = useState('')
  const [category, setCategory] = useState(defaultCategory)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    e.stopPropagation() // this form is rendered inside the edit form; don't let the submit bubble up and save it
    const file = fileRef.current.files[0]
    if (!file) return toast('Choose an image first', 'error')
    const fd = new FormData()
    fd.append('file', file); fd.append('alt', alt); fd.append('category', category)
    setBusy(true)
    try {
      const r = await client.post('/media', fd)
      toast('Image uploaded'); setAlt(''); fileRef.current.value = ''
      onUploaded(r.data)
    } catch (err) { toast(err.message, 'error') } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="Image file" className="text-sm" />
      <input value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="Description (alt text)" aria-label="Description" className="rounded-lg border border-sand px-3 py-2 text-sm" />
      <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" aria-label="Category" className="w-32 rounded-lg border border-sand px-3 py-2 text-sm" />
      <Button type="submit" loading={busy}>Upload</Button>
    </form>
  )
}

function Library({ onPick }) {
  const [category, setCategory] = useState('')
  const { data, loading, reload } = useFetch('/media', { limit: 60, category: category || undefined })
  const { data: cats } = useFetch('/media/categories')
  return (
    <div className="space-y-4">
      <UploadForm onUploaded={(m) => { reload(); onPick(m.url) }} />
      <select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-lg border border-sand bg-white px-3 py-2 text-sm">
        <option value="">All categories</option>
        {cats?.map((c) => <option key={c}>{c}</option>)}
      </select>
      {loading ? <p className="text-sm">Loading…</p> : !data?.length ? <p className="text-sm text-ink/60">No images yet. Upload one above.</p> : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {data.map((m) => (
            <li key={m._id}>
              <button type="button" onClick={() => onPick(m.url)} className="block w-full overflow-hidden rounded-lg border border-sand hover:ring-2 hover:ring-secondary">
                <img src={m.url} alt={m.alt} loading="lazy" className="h-28 w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// Value is an image URL string. Pick from the media library or upload a new file.
export default function ImagePicker({ label, value, onChange }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      {label && <p className="mb-1 text-sm font-medium">{label}</p>}
      <div className="flex items-center gap-3">
        {value ? <img src={value} alt="" className="h-14 w-20 rounded border border-sand object-cover" /> : <div className="flex h-14 w-20 items-center justify-center rounded border border-dashed border-sand text-xs text-ink/50">None</div>}
        <Button type="button" variant="outline" onClick={() => setOpen(true)}>{value ? 'Change' : 'Choose'}</Button>
        {value && <button type="button" onClick={() => onChange('')} className="text-sm text-red-700">Remove</button>}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Select an image" wide>
        <Library onPick={(url) => { onChange(url); setOpen(false) }} />
      </Modal>
    </div>
  )
}
