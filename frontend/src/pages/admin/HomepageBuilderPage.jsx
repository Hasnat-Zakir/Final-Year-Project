import { useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import ImagePicker from '../../components/cms/ImagePicker'
import ListEditor from '../../components/cms/ListEditor'
import { useToast } from '../../components/ui/Toast'

const TYPES = {
  hero: 'Hero (large image + heading)', text: 'Text block', banner: 'Promotional banner', cards: 'Card grid', cta: 'Call to action', content: 'Featured content (auto)',
}
const emptyCta = { label: '', link: '' }
const DEFAULT_CONFIG = {
  hero: { images: [], cta: emptyCta, secondaryCta: emptyCta, tertiaryCta: emptyCta, align: 'left' }, text: { body: '', align: 'left' },
  banner: { image: '', text: '', cta: emptyCta }, cards: { columns: 3, items: [] }, content: { source: 'destinations', category: '', featuredOnly: true, limit: 6, cta: emptyCta }, cta: { text: '', button: emptyCta },
}

const CtaFields = ({ label, value = emptyCta, onChange }) => (
  <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="mb-1 text-sm font-medium">{label}</legend>
    <Input label="Button text" value={value.label || ''} onChange={(e) => onChange({ ...value, label: e.target.value })} />
    <Input label="Link (path or URL)" value={value.link || ''} onChange={(e) => onChange({ ...value, link: e.target.value })} /></fieldset>
)
const Align = ({ value, onChange }) => (
  <div><label className="mb-1 block text-sm font-medium">Alignment</label>
    <select value={value || 'left'} onChange={(e) => onChange(e.target.value)} className="rounded-lg border border-sand bg-white px-3 py-2 text-sm"><option value="left">Left</option><option value="center">Centre</option></select></div>
)

const Eyebrow = ({ config, up }) => (
  <Input label="Small gold label above the title (optional, e.g. MUST-SEE PLACES)" value={config.eyebrow || ''} onChange={(e) => up({ eyebrow: e.target.value })} />
)

function ConfigFields({ type, config, set }) {
  const up = (patch) => set({ ...config, ...patch })
  return <>{type !== 'banner' && <Eyebrow config={config} up={up} />}<TypeFields type={type} config={config} up={up} /></>
}

function TypeFields({ type, config, up }) {
  if (type === 'hero') return (<>
    <div><p className="mb-2 text-sm font-medium">Background images (slideshow if more than one)</p>
      <ListEditor items={(config.images || []).map((url) => ({ url }))} onChange={(l) => up({ images: l.map((x) => x.url) })} max={8} addLabel="Add image" blank={() => ({ url: '' })}
        render={(it, u) => <ImagePicker value={it.url} onChange={(url) => u({ url })} folder="homepage" />} /></div>
    <Input label="Word(s) of the heading to show in gold italics (optional, must match the heading exactly)" value={config.highlight || ''} onChange={(e) => up({ highlight: e.target.value })} />
    <CtaFields label="Primary button" value={config.cta} onChange={(cta) => up({ cta })} />
    <CtaFields label="Secondary button" value={config.secondaryCta} onChange={(secondaryCta) => up({ secondaryCta })} />
    <CtaFields label="Third button" value={config.tertiaryCta} onChange={(tertiaryCta) => up({ tertiaryCta })} />
    <Align value={config.align} onChange={(align) => up({ align })} /></>)
  if (type === 'text') return (<>
    <div><label className="mb-1 block text-sm font-medium">Text</label>
      <textarea rows={6} value={config.body || ''} onChange={(e) => up({ body: e.target.value })} className="w-full rounded-lg border border-sand px-3 py-2 text-sm" /></div>
    <Align value={config.align} onChange={(align) => up({ align })} /></>)
  if (type === 'banner') return (<>
    <ImagePicker label="Background image" value={config.image} onChange={(image) => up({ image })} folder="homepage" />
    <Input label="Banner text" value={config.text || ''} onChange={(e) => up({ text: e.target.value })} />
    <CtaFields label="Button" value={config.cta} onChange={(cta) => up({ cta })} /></>)
  if (type === 'cards') return (<>
    <div><label className="mb-1 block text-sm font-medium">Columns</label>
      <select value={config.columns || 3} onChange={(e) => up({ columns: Number(e.target.value) })} className="rounded-lg border border-sand bg-white px-3 py-2 text-sm">{[2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select></div>
    <ListEditor items={config.items || []} onChange={(items) => up({ items })} max={24} addLabel="Add card" blank={() => ({ title: '', description: '', image: '', link: '' })}
      render={(it, u) => (<>
        <Input label="Title" value={it.title} onChange={(e) => u({ title: e.target.value })} />
        <Input label="Link" value={it.link || ''} onChange={(e) => u({ link: e.target.value })} />
        <Input label="Description" value={it.description || ''} onChange={(e) => u({ description: e.target.value })} className="sm:col-span-2" />
        <div className="sm:col-span-2"><ImagePicker label="Image" value={it.image} onChange={(image) => u({ image })} folder="homepage" /></div></>)} /></>)
  if (type === 'content') return (<>
    <div><label className="mb-1 block text-sm font-medium">Show</label>
      <select value={config.source || 'destinations'} onChange={(e) => up({ source: e.target.value })} className="rounded-lg border border-sand bg-white px-3 py-2 text-sm">
        <option value="destinations">Destinations</option><option value="regions">Regions</option><option value="culture">Cultural stories</option></select></div>
    {config.source === 'culture' && <Input label="Culture category slug (optional, e.g. traditional-food)" value={config.category || ''} onChange={(e) => up({ category: e.target.value })} />}
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={config.featuredOnly !== false} onChange={(e) => up({ featuredOnly: e.target.checked })} /> Only items marked Featured</label>
    <Input label="How many (1-12)" type="number" min="1" max="12" value={config.limit || 6} onChange={(e) => up({ limit: Number(e.target.value) })} />
    <CtaFields label="Link under the list" value={config.cta} onChange={(cta) => up({ cta })} /></>)
  return (<>
    <Input label="Text" value={config.text || ''} onChange={(e) => up({ text: e.target.value })} />
    <CtaFields label="Button" value={config.button} onChange={(button) => up({ button })} /></>)
}

export default function HomepageBuilderPage() {
  const toast = useToast()
  const { data: sections, loading, reload } = useFetch('/homepage-sections/manage')
  const [edit, setEdit] = useState(null) // { id?, type, title, subtitle, config, enabled }
  const [saving, setSaving] = useState(false)

  const run = async (fn, msg) => { try { await fn(); if (msg) toast(msg); reload() } catch (e) { toast(e.message, 'error') } }

  const move = (i, d) => {
    const ids = sections.map((s) => s._id); const j = i + d
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    run(() => client.patch('/homepage-sections/reorder', { ids }))
  }
  const save = async (e) => {
    e.preventDefault(); setSaving(true)
    try {
      const { id, type, title, subtitle, config, enabled } = edit
      if (id) await client.patch(`/homepage-sections/${id}`, { title, subtitle, config, enabled })
      else await client.post('/homepage-sections', { type, title, subtitle, config, enabled })
      toast('Section saved'); setEdit(null); reload()
    } catch (er) { toast(er.details ? `${er.message}: ${er.details.map((d) => d.message).join('; ')}` : er.message, 'error') } finally { setSaving(false) }
  }

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">Homepage builder</h1>
        <select aria-label="Add section" value="" onChange={(e) => e.target.value && setEdit({ type: e.target.value, title: '', subtitle: '', enabled: true, config: structuredClone(DEFAULT_CONFIG[e.target.value]) })}
          className="rounded-lg border border-primary bg-white px-3 py-2 text-sm text-primary">
          <option value="">+ Add section…</option>{Object.entries(TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>
      <p className="text-sm text-ink/70">Sections appear on the homepage from top to bottom. Disabled sections stay saved but are hidden.</p>
      {loading ? <p>Loading…</p> : !sections.length ? <p className="card p-6 text-ink/70">No sections yet. Add a Hero section to begin.</p> : (
        <ul className="space-y-3">
          {sections.map((s, i) => (
            <li key={s._id} className={`card flex flex-wrap items-center gap-3 p-4 ${s.enabled ? '' : 'opacity-60'}`}>
              <div className="min-w-0 flex-1"><p className="truncate font-medium">{s.title || '(untitled)'}</p><p className="text-xs text-ink/60">{TYPES[s.type]}{s.enabled ? '' : ' · hidden'}</p></div>
              <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="px-1 disabled:opacity-30">↑</button>
              <button onClick={() => move(i, 1)} disabled={i === sections.length - 1} aria-label="Move down" className="px-1 disabled:opacity-30">↓</button>
              <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={s.enabled} onChange={(e) => run(() => client.patch(`/homepage-sections/${s._id}`, { enabled: e.target.checked }))} /> Show</label>
              <button onClick={() => setEdit({ id: s._id, ...structuredClone({ type: s.type, title: s.title, subtitle: s.subtitle, enabled: s.enabled, config: { ...DEFAULT_CONFIG[s.type], ...s.config } }) })} className="text-sm text-secondary">Edit</button>
              <button onClick={() => window.confirm('Delete this section?') && run(() => client.delete(`/homepage-sections/${s._id}`), 'Section deleted')} className="text-sm text-red-700">Delete</button>
            </li>
          ))}
        </ul>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit ? `${edit.id ? 'Edit' : 'New'}: ${TYPES[edit.type]}` : ''} wide>
        {edit && (
          <form onSubmit={save} className="space-y-4">
            <Input label="Heading" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            <Input label="Description" value={edit.subtitle} onChange={(e) => setEdit({ ...edit, subtitle: e.target.value })} />
            <ConfigFields type={edit.type} config={edit.config} set={(config) => setEdit({ ...edit, config })} />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.enabled} onChange={(e) => setEdit({ ...edit, enabled: e.target.checked })} /> Show on homepage</label>
            <Button type="submit" loading={saving}>Save section</Button>
          </form>
        )}
      </Modal>
    </div>
  )
}
