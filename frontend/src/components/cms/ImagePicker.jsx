import { useRef, useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import { useToast } from '../ui/Toast'
import { thumbOf, isVideo } from '../content/Slideshow'
import { slug } from './mediaFolder'

// folder: where the file is stored under uploads/ (pre-filled from what is being edited, and can be changed).
export function UploadForm({ onUploaded, defaultFolder = 'general' }) {
  const toast = useToast()
  const fileRef = useRef()
  const [alt, setAlt] = useState('')
  const [folder, setFolder] = useState(defaultFolder)
  const [busy, setBusy] = useState(false)
  const clean = folder.toLowerCase().split('/').map((x) => slug(x)).filter(Boolean).join('/') || 'general'

  const submit = async (e) => {
    e.preventDefault()
    e.stopPropagation() // this form is rendered inside the edit form; don't let the submit bubble up and save it
    const file = fileRef.current.files[0]
    if (!file) return toast('Choose an image first', 'error')
    const fd = new FormData()
    fd.append('file', file); fd.append('alt', alt); fd.append('folder', clean)
    setBusy(true)
    try {
      const r = await client.post('/media', fd)
      toast(`Image saved in uploads/${r.data.folder}`); setAlt(''); fileRef.current.value = ''
      onUploaded(r.data)
    } catch (err) { toast(err.message, 'error') } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex flex-wrap items-end gap-3">
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="Image file" className="text-sm" />
        <input value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="Description (alt text)" aria-label="Description" className="rounded-lg border border-sand px-3 py-2 text-sm" />
        <Button type="submit" loading={busy}>Upload</Button>
      </div>
      <label className="flex flex-wrap items-center gap-2 text-sm"><span className="font-medium">Save in folder</span>
        <span className="flex min-w-64 flex-1 items-center rounded-lg border border-sand bg-white text-sm"><span className="pl-3 text-ink/50">uploads/</span>
          <input value={folder} onChange={(e) => setFolder(e.target.value)} aria-label="Folder" className="w-full rounded-lg px-1 py-2 focus:outline-none" /></span></label>
      <p className="text-xs text-ink/60">Filled in from what you are editing, so you can find the picture later (e.g. regions/hunza/attabad-lake, culture/languages/burushaski). Use / for sub-folders.</p>
    </form>
  )
}

// Paste an image address or a YouTube video link instead of uploading a file.
function LinkForm({ onPick }) {
  const [url, setUrl] = useState('')
  const ok = /^https?:\/\/\S+$/.test(url.trim())
  const use = (e) => { e.preventDefault(); e.stopPropagation(); if (ok) onPick(url.trim()) }
  return (
    <form onSubmit={use} className="flex flex-wrap items-end gap-3 rounded-lg bg-sand/40 p-3">
      <label className="flex-1 text-sm">Or paste a link - a YouTube video or an image address
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=..." className="mt-1 w-full rounded-lg border border-sand px-3 py-2 text-sm" />
      </label>
      <Button type="submit" variant="outline" disabled={!ok}>Use link</Button>
      {!ok && <p className="w-full text-xs text-ink/60">{url.trim() ? 'This is not a full link. It must start with http:// or https://' : 'Paste a link above to enable this button.'}</p>}
    </form>
  )
}

function Library({ onPick, folder }) {
  const [filter, setFilter] = useState(null) // null = this item's folder if it has pictures, otherwise all
  const { data: folders, reload: reloadFolders } = useFetch('/media/folders')
  const hasOwn = folders?.some((f) => f.folder === folder || f.folder.startsWith(`${folder}/`))
  const active = filter ?? (hasOwn ? folder : '')
  const { data, loading, reload } = useFetch('/media', { limit: 60, folder: active || undefined })
  return (
    <div className="space-y-4">
      <UploadForm key={folder} defaultFolder={folder} onUploaded={(m) => { reload(); reloadFolders(); onPick(m.url) }} />
      <LinkForm onPick={onPick} />
      <FolderSelect folders={folders} value={active} onChange={setFilter} extra={folder} />
      {loading ? <p className="text-sm">Loading…</p> : !data?.length ? <p className="text-sm text-ink/60">No images in this folder yet. Upload one above.</p> : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {data.map((m) => (
            <li key={m._id}>
              <button type="button" onClick={() => onPick(m.url)} className="block w-full overflow-hidden rounded-lg border border-sand text-left hover:ring-2 hover:ring-secondary">
                <img src={m.url} alt={m.alt} loading="lazy" className="h-28 w-full object-cover" />
                <span className="block truncate px-2 py-1 text-[11px] text-ink/60" title={m.folder}>{m.folder}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// Folder filter: every folder (with its parents, so "regions/hunza" also shows its places) and the image count.
export function FolderSelect({ folders, value, onChange, extra }) {
  const counts = {}
  for (const { folder: f, count } of folders || []) {
    const parts = f.split('/')
    parts.forEach((_, i) => { const k = parts.slice(0, i + 1).join('/'); counts[k] = (counts[k] || 0) + count })
  }
  const keys = Object.keys(counts).sort()
  return (
    <select aria-label="Filter by folder" value={value} onChange={(e) => onChange(e.target.value)} className="max-w-full rounded-lg border border-sand bg-white px-3 py-2 text-sm">
      <option value="">All folders</option>
      {extra && !counts[extra] && <option value={extra}>{extra} (empty)</option>}
      {keys.map((k) => <option key={k} value={k}>{k} ({counts[k]})</option>)}
    </select>
  )
}

// Value is an image URL string. Pick from the media library or upload a new file.
export default function ImagePicker({ label, value, onChange, folder = 'general' }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      {label && <p className="mb-1 text-sm font-medium">{label}</p>}
      <div className="flex items-center gap-3">
        {value ? <span className="relative"><img src={thumbOf(value)} alt="" className="h-14 w-20 rounded border border-sand object-cover" />{isVideo(value) && <span className="absolute inset-0 flex items-center justify-center text-xl text-white drop-shadow">▶</span>}</span> : <div className="flex h-14 w-20 items-center justify-center rounded border border-dashed border-sand text-xs text-ink/50">None</div>}
        <Button type="button" variant="outline" onClick={() => setOpen(true)}>{value ? 'Change' : 'Choose'}</Button>
        {value && <button type="button" onClick={() => onChange('')} className="text-sm text-red-700">Remove</button>}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Select an image" wide>
        <Library folder={folder} onPick={(url) => { onChange(url); setOpen(false) }} />
      </Modal>
    </div>
  )
}
