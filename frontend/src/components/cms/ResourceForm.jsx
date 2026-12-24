import { useState, useId } from 'react'
import useFetch from '../../hooks/useFetch'
import Input from '../ui/Input'
import Button from '../ui/Button'
import ImagePicker from './ImagePicker'
import ListEditor from './ListEditor'
import CoordsPicker from '../map/CoordsPicker'
import { folderFor } from './mediaFolder'

const box = 'w-full rounded-lg border border-sand bg-white px-3 py-2 text-sm'
const getIn = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o)
const setIn = (o, path, val) => { const ks = path.split('.'); let c = o; ks.slice(0, -1).forEach((k) => { c = c[k] ??= {} }); c[ks.at(-1)] = val }
const idOf = (v) => (v && typeof v === 'object' ? v._id : v)

function Options({ from, children }) {
  const { data } = useFetch(from, { limit: 100 })
  return children(data || [])
}

// Turn an API record into form state.
export function toFormValues(fields, rec = {}) {
  const v = {}
  for (const f of fields) {
    if (f.type === 'coords') v.coords = { lat: rec.lat ?? '', lng: rec.lng ?? '' }
    else if (f.type === 'refselect') v[f.name] = idOf(rec[f.name]) || ''
    else if (f.type === 'refmulti') v[f.name] = (rec[f.name] || []).map(idOf)
    else if (f.type === 'checkbox') v[f.name] = rec[f.name] ?? f.default ?? (f.name === 'needsReview')
    else if (f.type === 'number') v[f.name] = rec[f.name] ?? f.default ?? 0
    else if (f.type === 'date') v[f.name] = rec[f.name] ? String(rec[f.name]).slice(0, 10) : ''
    else if (f.type === 'lines') v[f.name] = (rec[f.name] || []).join('\n')
    else if (f.type === 'itinerary') v[f.name] = (rec[f.name] || []).map(({ title, description }) => ({ title, description: description || '' }))
    else if (f.type === 'routeDays') v[f.name] = (rec[f.name] || []).map((d) => ({ title: d.title || '', destinations: (d.destinations || []).map(idOf), km: d.km ?? 0, extraCost: d.extraCost ?? 0, note: d.note || '' }))
    else if (['images', 'tags', 'multiselect', 'facts'].includes(f.type)) v[f.name] = rec[f.name] || []
    else v[f.name] = getIn(rec, f.name) ?? ''
  }
  return v
}

// Turn form state into an API payload (drops empty optional values).
export function toPayload(fields, v, isNew) {
  const out = {}
  for (const f of fields) {
    const val = v[f.name]
    if (f.type === 'coords') {
      if (val.lat !== '' && val.lng !== '') { out.lat = Number(val.lat); out.lng = Number(val.lng) }
    } else if (f.type === 'refselect') { if (val) out[f.name] = val }
    else if (f.type === 'number') { if (f.optional && (val === '' || val == null || Number(val) === 0)) { if (!isNew) out[f.name] = undefined } else out[f.name] = Number(val) || 0 }
    else if (f.type === 'tags') out[f.name] = val.map((t) => t.trim()).filter(Boolean)
    else if (f.type === 'facts') out[f.name] = val.filter((x) => x.label && x.value)
    else if (f.type === 'date') { if (val) out[f.name] = val }
    else if (f.type === 'lines') out[f.name] = val.split('\n').map((s) => s.trim()).filter(Boolean)
    else if (f.type === 'itinerary') out[f.name] = val.filter((x) => x.title.trim())
    else if (f.type === 'routeDays') out[f.name] = val.filter((x) => x.title.trim()).map((d) => ({ ...d, km: Number(d.km) || 0, extraCost: Number(d.extraCost) || 0 }))
    else if (f.type === 'images') out[f.name] = val.filter(Boolean)
    else if (f.type === 'image') { if (val || !isNew) out[f.name] = val }
    else if (f.type === 'text' || f.type === 'textarea' || f.type === 'html') { if (val !== '' || !isNew) setIn(out, f.name, val) }
    else out[f.name] = val
  }
  return out
}

// resource: what is being edited (e.g. 'destinations'); decides which uploads/ folder new pictures go into.
export default function ResourceForm({ fields, values, setValues, errors = {}, onSubmit, submitting, submitLabel = 'Save', resource }) {
  const [tagText, setTagText] = useState({})
  const regionField = fields.find((f) => f.name === 'region' && f.type === 'refselect')
  const catField = fields.find((f) => f.name === 'category' && f.type === 'refselect')
  const { data: regionOpts } = useFetch(resource && regionField ? regionField.from : null, { limit: 100 })
  const { data: catOpts } = useFetch(resource && catField ? catField.from : null, { limit: 100 })
  const folder = folderFor(resource, values, { region: regionOpts?.find((o) => o._id === values.region)?.name, category: catOpts?.find((o) => o._id === values.category)?.name })
  const uid = useId()
  const set = (name, val) => setValues((cur) => ({ ...cur, [name]: val }))

  const render = (f) => {
    const v = values[f.name]
    const fid = `${uid}-${f.name}` // links each label to its field
    const err = errors[f.name] || (f.type === 'coords' && (errors.lat || errors.lng))
    switch (f.type) {
      case 'text': case 'number':
        return <Input label={f.label} type={f.type} value={v} onChange={(e) => set(f.name, e.target.value)} error={err} required={f.required} />
      case 'textarea': case 'html':
        return <div><label htmlFor={fid} className="mb-1 block text-sm font-medium">{f.label}</label>
          <textarea id={fid} rows={f.type === 'html' ? 8 : 3} value={v} onChange={(e) => set(f.name, e.target.value)} className={`${box} ${f.type === 'html' ? 'font-mono' : ''}`} />
          {err && <p role="alert" className="mt-1 text-xs text-red-700">{err}</p>}</div>
      case 'select':
        return <div><label htmlFor={fid} className="mb-1 block text-sm font-medium">{f.label}</label>
          <select id={fid} value={v} onChange={(e) => set(f.name, e.target.value)} className={box} required={f.required}>
            <option value="">Select…</option>{f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
      case 'refselect':
        return <Options from={f.from}>{(opts) => (
          <div><label htmlFor={fid} className="mb-1 block text-sm font-medium">{f.label}</label>
            <select id={fid} value={v} onChange={(e) => set(f.name, e.target.value)} className={box} required={f.required}>
              <option value="">Select…</option>{opts.map((o) => <option key={o._id} value={o._id}>{o.name || o.title}</option>)}</select></div>)}</Options>
      case 'refmulti':
        return <Options from={f.from}>{(opts) => (
          <fieldset><legend className="mb-1 text-sm font-medium">{f.label}</legend>
            <div className="grid max-h-40 gap-1 overflow-y-auto rounded-lg border border-sand p-2 sm:grid-cols-2">
              {opts.map((o) => (
                <label key={o._id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={v.includes(o._id)} onChange={(e) => set(f.name, e.target.checked ? [...v, o._id] : v.filter((x) => x !== o._id))} />{o.name || o.title}</label>))}
              {!opts.length && <p className="text-sm text-ink/50">Nothing available yet.</p>}
            </div></fieldset>)}</Options>
      case 'multiselect':
        return <fieldset><legend className="mb-1 text-sm font-medium">{f.label}</legend>
          <div className="flex flex-wrap gap-4">{f.options.map((o) => (
            <label key={o.value} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.includes(o.value)}
              onChange={(e) => set(f.name, e.target.checked ? [...v, o.value] : v.filter((x) => x !== o.value))} />{o.label}</label>))}</div></fieldset>
      case 'image':
        return <ImagePicker label={f.label} value={v} onChange={(url) => set(f.name, url)} folder={folder} />
      case 'images':
        return <div><p className="mb-2 text-sm font-medium">{f.label}</p>
          <ListEditor items={v.map((url) => ({ url }))} onChange={(l) => set(f.name, l.map((x) => x.url))} addLabel="Add image" blank={() => ({ url: '' })} max={30}
            render={(it, up) => <ImagePicker value={it.url} onChange={(url) => up({ url })} folder={folder} />} /></div>
      case 'tags':
        return <Input label={f.label} value={tagText[f.name] ?? v.join(', ')}
          onChange={(e) => { setTagText({ ...tagText, [f.name]: e.target.value }); set(f.name, e.target.value.split(',')) }} />
      case 'coords':
        return <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="mb-1 text-sm font-medium">{f.label}</legend>
          <div className="sm:col-span-2"><CoordsPicker lat={v.lat} lng={v.lng} onChange={(c) => set('coords', c)} /></div>
          <Input label="Latitude" type="number" step="any" value={v.lat} onChange={(e) => set('coords', { ...v, lat: e.target.value })} required={f.required} error={errors.lat} />
          <Input label="Longitude" type="number" step="any" value={v.lng} onChange={(e) => set('coords', { ...v, lng: e.target.value })} required={f.required} error={errors.lng} />
          <p className="text-xs text-ink/60 sm:col-span-2">Gilgit-Baltistan is roughly 34.3–37.2°N, 72.3–77.9°E. Verify against a map before publishing.</p></fieldset>
      case 'facts':
        return <div><p className="mb-2 text-sm font-medium">{f.label}</p>
          <ListEditor items={v} onChange={(l) => set(f.name, l)} addLabel="Add fact" max={20} blank={() => ({ label: '', value: '' })}
            render={(it, up) => (<><Input label="Label" value={it.label} onChange={(e) => up({ label: e.target.value })} /><Input label="Value" value={it.value} onChange={(e) => up({ value: e.target.value })} /></>)} /></div>
      case 'routeDays':
        return <Options from="/destinations/manage">{(opts) => (
          <div><p className="mb-1 text-sm font-medium">{f.label}</p>
            <p className="mb-2 text-xs text-ink/60">Hotels are picked automatically near the last destination of each day. Kilometres set the transport cost; "extra cost" is per group (jeeps, boats).</p>
            <ListEditor items={v} onChange={(l) => set(f.name, l)} addLabel="Add day" max={30} blank={() => ({ title: '', destinations: [], km: 0, extraCost: 0, note: '' })}
              render={(it, up, i) => (<>
                <Input label={`Day ${i + 1} title`} value={it.title} onChange={(e) => up({ title: e.target.value })} />
                <div><label htmlFor={`${fid}-${i}-add`} className="mb-1 block text-sm font-medium">Destinations (in order)</label>
                  <div className="mb-1 flex flex-wrap gap-1">{it.destinations.map((d) => (
                    <span key={d} className="inline-flex items-center gap-1 rounded-full bg-mist px-2 py-0.5 text-xs">{opts.find((o) => o._id === d)?.name || '…'}
                      <button type="button" aria-label="Remove" className="text-red-700" onClick={() => up({ destinations: it.destinations.filter((x) => x !== d) })}>×</button></span>))}</div>
                  <select id={`${fid}-${i}-add`} value="" onChange={(e) => e.target.value && up({ destinations: [...it.destinations, e.target.value] })} className={box}>
                    <option value="">+ Add a destination…</option>{opts.filter((o) => !it.destinations.includes(o._id)).map((o) => <option key={o._id} value={o._id}>{o.name}</option>)}</select></div>
                <Input label="Driving that day (km)" type="number" min="0" value={it.km} onChange={(e) => up({ km: e.target.value })} />
                <Input label="Extra cost for the group (PKR)" type="number" min="0" value={it.extraCost} onChange={(e) => up({ extraCost: e.target.value })} />
                <Input className="sm:col-span-2" label="Note for travellers" value={it.note} onChange={(e) => up({ note: e.target.value })} />
              </>)} /></div>)}</Options>
      case 'date':
        return <Input label={f.label} type="date" value={v} onChange={(e) => set(f.name, e.target.value)} error={err} required={f.required} />
      case 'lines':
        return <div><label htmlFor={fid} className="mb-1 block text-sm font-medium">{f.label}</label>
          <textarea id={fid} rows={4} value={v} onChange={(e) => set(f.name, e.target.value)} className={box} placeholder="One item per line" /></div>
      case 'itinerary':
        return <div><p className="mb-2 text-sm font-medium">{f.label} (days are numbered automatically)</p>
          <ListEditor items={v} onChange={(l) => set(f.name, l)} addLabel="Add day" max={60} blank={() => ({ title: '', description: '' })}
            render={(it, up, i) => (<><Input label={`Day ${i + 1} title`} value={it.title} onChange={(e) => up({ title: e.target.value })} />
              <div><label className="mb-1 block text-sm font-medium">Details</label><textarea rows={2} value={it.description} onChange={(e) => up({ description: e.target.value })} className={box} /></div></>)} /></div>
      case 'checkbox':
        return <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!v} onChange={(e) => set(f.name, e.target.checked)} />{f.label}</label>
      default: return null
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {fields.map((f) => <div key={f.name}>{render(f)}</div>)}
      <div className="sticky -bottom-6 -mx-6 -mb-6 border-t border-sand bg-white px-6 py-3">
        <Button type="submit" loading={submitting}>{submitLabel}</Button>
      </div>
    </form>
  )
}
