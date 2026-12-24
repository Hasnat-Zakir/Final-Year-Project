import { useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import ImagePicker from '../../components/cms/ImagePicker'
import { useToast } from '../../components/ui/Toast'

const blank = { slug: '', title: '', body: '', status: 'draft' }
const SUGGESTED = ['about-us', 'contact-us', 'privacy-policy', 'terms-and-conditions']

export default function PagesPage() {
  const toast = useToast()
  const { data, loading, reload } = useFetch('/pages', { limit: 50 })
  const [edit, setEdit] = useState(null)
  const [saving, setSaving] = useState(false)
  const [img, setImg] = useState('')

  const save = async (e) => {
    e.preventDefault(); setSaving(true)
    try {
      const { _id, slug, title, body, status } = edit
      if (_id) await client.patch(`/pages/${_id}`, { slug, title, body, status })
      else await client.post('/pages', { slug, title, body, status })
      toast('Page saved'); setEdit(null); reload()
    } catch (er) { toast(er.details ? er.details.map((d) => d.message).join('; ') : er.message, 'error') } finally { setSaving(false) }
  }
  const del = async (p) => {
    if (!window.confirm(`Delete "${p.title}"?`)) return
    try { await client.delete(`/pages/${p._id}`); toast('Page deleted'); reload() } catch (e) { toast(e.message, 'error') }
  }
  const missing = SUGGESTED.filter((s) => !data?.some((p) => p.slug === s))

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-2xl">Pages</h1><Button onClick={() => setEdit({ ...blank })}>New page</Button></div>
      <p className="text-sm text-ink/70">Pages are shown at <code>/p/&lt;slug&gt;</code>. Only published pages are public. HTML is allowed; scripts are removed automatically.</p>
      {missing.length > 0 && <p className="text-sm">Not created yet: {missing.map((s) => <button key={s} className="mr-2 text-secondary underline" onClick={() => setEdit({ ...blank, slug: s, title: s.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') })}>{s}</button>)}</p>}
      {loading ? <p>Loading…</p> : (
        <ul className="space-y-2">
          {data?.map((p) => (
            <li key={p._id} className="card flex items-center gap-3 p-3">
              <div className="flex-1"><p className="font-medium">{p.title}</p><p className="text-xs text-ink/60">/p/{p.slug} · <span className={p.status === 'published' ? 'text-primary' : ''}>{p.status}</span></p></div>
              <button className="text-sm text-secondary" onClick={() => setEdit({ ...p })}>Edit</button>
              <button className="text-sm text-red-700" onClick={() => del(p)}>Delete</button>
            </li>
          ))}
        </ul>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?._id ? 'Edit page' : 'New page'} wide>
        {edit && (
          <form onSubmit={save} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Title" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} required />
              <Input label="Slug (a-z, 0-9, -)" value={edit.slug} onChange={(e) => setEdit({ ...edit, slug: e.target.value.toLowerCase() })} required />
            </div>
            <div><label className="mb-1 block text-sm font-medium">Content (HTML)</label>
              <textarea rows={12} value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} className="w-full rounded-lg border border-sand px-3 py-2 font-mono text-sm" /></div>
            <div className="flex flex-wrap items-end gap-3">
              <ImagePicker label="Insert image" value={img} onChange={(url) => { if (url) { setEdit({ ...edit, body: `${edit.body}\n<img src="${url}" alt="" />` }); setImg('') } }} folder={`pages/${edit.slug || 'new-page'}`} />
              <select aria-label="Status" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })} className="rounded-lg border border-sand bg-white px-3 py-2 text-sm">
                <option value="draft">Draft</option><option value="published">Published</option></select>
              <Button type="submit" loading={saving}>Save page</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
