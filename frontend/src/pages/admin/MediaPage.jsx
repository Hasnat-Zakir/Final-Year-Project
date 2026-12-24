import { useEffect, useRef, useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import useDebounce from '../../hooks/useDebounce'
import { UploadForm, FolderSelect } from '../../components/cms/ImagePicker'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Pagination from '../../components/ui/Pagination'
import { useToast } from '../../components/ui/Toast'

export default function MediaPage() {
  const toast = useToast()
  const [q, setQ] = useState('')
  const [folder, setFolder] = useState('')
  const [page, setPage] = useState(1)
  const [sel, setSel] = useState(null)
  const dq = useDebounce(q)
  useEffect(() => setPage(1), [dq, folder])
  const { data, meta, loading, reload } = useFetch('/media', { q: dq || undefined, folder: folder || undefined, page, limit: 24 })
  const { data: folders, reload: reloadFolders } = useFetch('/media/folders')
  const replaceRef = useRef()

  const refresh = () => { reload(); reloadFolders() }
  const run = async (fn, msg) => { try { await fn(); toast(msg); refresh() } catch (e) { toast(e.message, 'error'); return false } return true }

  const save = async (e) => {
    e.preventDefault()
    if (await run(() => client.patch(`/media/${sel._id}`, { alt: sel.alt, folder: sel.folder }), 'Saved - pages using this image were updated')) setSel(null)
  }
  const replace = async () => {
    const file = replaceRef.current.files[0]; if (!file) return toast('Choose a file first', 'error')
    const fd = new FormData(); fd.append('file', file)
    if (await run(() => client.put(`/media/${sel._id}/file`, fd), 'Image replaced everywhere it was used')) setSel(null)
  }
  const del = async () => {
    if (!window.confirm('Delete this image?')) return
    try { await client.delete(`/media/${sel._id}`) } catch (e) {
      if (!/force/.test(e.message) || !window.confirm(`${e.message}\n\nDelete anyway? Pages using it will show a broken image.`)) return toast(e.message, 'error')
      await client.delete(`/media/${sel._id}`, { params: { force: true } })
    }
    toast('Deleted'); setSel(null); refresh()
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl">Media library</h1>
      <p className="text-sm text-ink/70">Pictures are stored in folders under <code>uploads/</code> by what they show, e.g. <code>regions/hunza/attabad-lake</code> or <code>culture/languages/burushaski</code>. Uploading from an edit form fills the folder in for you.</p>
      <div className="card p-4"><UploadForm key={folder} defaultFolder={folder || 'general'} onUploaded={refresh} /></div>
      <div className="flex flex-wrap gap-3">
        <Input aria-label="Search images" placeholder="Search description or filename" value={q} onChange={(e) => setQ(e.target.value)} className="w-64" />
        <FolderSelect folders={folders} value={folder} onChange={setFolder} />
      </div>
      {loading ? <p>Loading…</p> : !data?.length ? <p className="text-ink/60">No images found.</p> : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {data.map((m) => (
            <li key={m._id}>
              <button onClick={() => setSel({ ...m })} className="card block w-full overflow-hidden text-left">
                <img src={m.url} alt={m.alt} loading="lazy" className="h-28 w-full object-cover" />
                <span className="block truncate px-2 pt-2 text-xs">{m.alt || m.filename}</span><span className="block truncate px-2 pb-2 text-[11px] text-ink/50" title={m.folder}>{m.folder}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Pagination meta={meta} onChange={setPage} />

      <Modal open={!!sel} onClose={() => setSel(null)} title="Image details">
        {sel && (
          <form onSubmit={save} className="space-y-4">
            <img src={sel.url} alt={sel.alt} className="max-h-56 rounded-lg" />
            <p className="text-xs text-ink/60">{sel.width}×{sel.height} · {(sel.size / 1024).toFixed(0)} KB · <code>{sel.url}</code></p>
            <Input label="Description (alt text)" value={sel.alt} onChange={(e) => setSel({ ...sel, alt: e.target.value })} />
            <Input label="Folder (changing it moves the file; every page using it is updated)" value={sel.folder || 'general'} onChange={(e) => setSel({ ...sel, folder: e.target.value.toLowerCase() })} />
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit">Save</Button>
              <input ref={replaceRef} type="file" accept="image/*" aria-label="Replacement file" className="text-sm" />
              <Button type="button" variant="outline" onClick={replace}>Replace file</Button>
              <Button type="button" variant="danger" onClick={del} className="ml-auto">Delete</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
