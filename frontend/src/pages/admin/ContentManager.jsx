import { useEffect, useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import useDebounce from '../../hooks/useDebounce'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import Pagination from '../../components/ui/Pagination'
import ResourceForm, { toFormValues, toPayload } from '../../components/cms/ResourceForm'
import { useToast } from '../../components/ui/Toast'
import { CONTENT } from './contentConfigs'
import { thumbOf } from '../../components/content/Slideshow'

const sel = 'rounded-lg border border-sand bg-white px-3 py-2 text-sm'

function Select({ f, value, onChange, options }) {
  return (
    <select aria-label={f.label} value={value || ''} onChange={(e) => onChange(e.target.value || undefined)} className={sel}>
      <option value="">{f.label}</option>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}
function RefFilter({ f, ...rest }) {
  const { data } = useFetch(f.optionsFrom, { limit: 100 })
  return <Select f={f} {...rest} options={(data || []).map((o) => ({ value: o[f.valueKey], label: o[f.labelKey] }))} />
}
const FilterSelect = ({ f, ...rest }) => (f.optionsFrom ? <RefFilter f={f} {...rest} /> : <Select f={f} options={f.options} {...rest} />)

const idOf = (x) => x?._id || x
const strip = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

// Where each kind of content shows up on the public website, so editors know what a change affects.
const PUBLIC = {
  regions: { where: 'the Explore page and each region\'s own page', url: (r) => `/regions/${r.slug}` },
  destinations: { where: 'Explore, the Map and region pages. Featured places also appear on the homepage', url: (r) => `/destinations/${r.slug}` },
  categories: { where: 'the Culture page, as the sections visitors can open', url: (r) => `/culture/${r.slug}` },
  articles: { where: 'the Culture pages. Featured ones also appear on the homepage', url: (r) => r.category?.slug && `/culture/${r.category.slug}/${r.slug}` },
  blog: { where: 'the Blog page', url: (r) => `/blog/${r.slug}` },
  faqs: { where: 'the FAQ page', url: () => '/faq' },
  testimonials: { where: 'the Testimonials page', url: () => '/testimonials' },
  emergency: { where: 'the Emergency page', url: () => '/emergency' },
  tripRoutes: { where: 'the Plan my trip page, where each route is priced for the traveller\'s budget', url: () => '/plan-trip' },
  places: { where: 'the Map page as an icon (by type), plus its own small page', url: (r) => `/places/${r.slug}` },
}

const text = (r) => r.summary || strip(r.answer) || r.quote || [r.phone, r.area].filter(Boolean).join(' · ') || r.description || ''
const tag = (r, cfg) => cfg.columns?.map((c) => (c.render ? c.render(r) : r[c.key])).filter(Boolean).join(' · ')

function ItemCard({ r, cfg, view, onEdit, onToggle, onDelete }) {
  const img = thumbOf(r.image || r.images?.[0])
  const live = r.status === 'published'
  const url = view?.url(r)
  return (
    <div className="card flex flex-col overflow-hidden">
      <button type="button" onClick={onEdit} className="block text-left" title="Click to edit">
        {img
          ? <img src={img} alt="" loading="lazy" className="h-40 w-full object-cover" />
          : <div className="flex h-40 flex-col items-center justify-center gap-1 bg-sand/60 text-center text-earth/70">
              <span className="font-serif text-lg">{r[cfg.nameKey]}</span>
              {'images' in r || 'image' in r ? <span className="text-xs">No photo yet - click Edit to add one</span> : null}
            </div>}
      </button>
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex flex-wrap gap-1.5 text-xs">
          <span className={`rounded-full px-2 py-0.5 ${live ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'}`}>{live ? '● Visible on website' : '○ Hidden (draft)'}</span>
          {r.featured && <span className="rounded-full bg-sand px-2 py-0.5">★ On homepage</span>}
          {r.needsReview && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">Check facts</span>}
        </div>
        {tag(r, cfg) && <p className="mb-1 text-xs uppercase tracking-wide text-secondary">{tag(r, cfg)}</p>}
        <h3 className="text-lg">{r[cfg.nameKey]}</h3>
        {text(r) && <p className="mt-1 line-clamp-2 text-sm text-ink/70">{text(r)}</p>}
        <div className="mt-auto flex flex-wrap gap-2 pt-4 text-sm">
          <Button onClick={onEdit}>Edit</Button>
          <Button variant="outline" onClick={onToggle}>{live ? 'Hide from website' : 'Show on website'}</Button>
          {live && url && <a href={url} target="_blank" rel="noopener noreferrer" className="self-center text-secondary underline">View on site ↗</a>}
          <button type="button" onClick={onDelete} className="ml-auto self-center text-red-700">Delete</button>
        </div>
      </div>
    </div>
  )
}

function AddCard({ label, onClick }) {
  return (
    <button type="button" onClick={onClick}
      className="flex min-h-[16rem] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-sand p-6 text-center text-ink/60 hover:border-secondary hover:text-secondary">
      <span className="text-4xl leading-none">+</span>
      <span className="font-medium">{label}</span>
      <span className="text-xs">Empty space for your own entry</span>
    </button>
  )
}

// Generic CMS editor for any config in contentConfigs.js, laid out as cards like the public website.
export default function ContentManager({ resource }) {
  const cfg = CONTENT[resource]
  const view = PUBLIC[resource]
  const toast = useToast()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [fv, setFv] = useState({})
  const [page, setPage] = useState(1)
  const dq = useDebounce(q)
  const key = JSON.stringify([resource, dq, status, fv])
  useEffect(() => setPage(1), [key])
  const grouped = !!cfg.groupBy
  const { data, meta, loading, error, reload } = useFetch(`${cfg.endpoint}/manage`, { ...fv, q: dq || undefined, status: status || undefined, page, limit: grouped ? 50 : 15 })
  const { data: groups } = useFetch(grouped ? cfg.groupBy.from : null, { limit: 50 })

  const [edit, setEdit] = useState(null) // { id?, values }
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const open = (rec) => { setErrors({}); setEdit({ id: rec?._id, values: toFormValues(cfg.fields, rec) }) }
  const run = async (fn, msg) => { try { await fn(); toast(msg); reload() } catch (e) { toast(e.message, 'error') } }
  const name = (r) => r[cfg.nameKey]
  const cardProps = (r) => ({
    r, cfg, view, onEdit: () => open(r),
    onToggle: () => run(() => client.patch(`${cfg.endpoint}/${r._id}/publish`, { published: r.status !== 'published' }),
      r.status === 'published' ? `"${name(r)}" is now hidden from the website` : `"${name(r)}" is now visible on the website`),
    onDelete: () => window.confirm(`Delete "${name(r)}" permanently?\n\nIt will be removed from the website and cannot be undone. To remove it only for a while, use "Hide from website" instead.`)
      && run(() => client.delete(`${cfg.endpoint}/${r._id}`), 'Deleted'),
  })

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setErrors({})
    const body = toPayload(cfg.fields, edit.values, !edit.id)
    try {
      if (edit.id) await client.patch(`${cfg.endpoint}/${edit.id}`, body)
      else await client.post(cfg.endpoint, body)
      toast(`${cfg.singular[0].toUpperCase()}${cfg.singular.slice(1)} saved`); setEdit(null); reload()
    } catch (er) {
      toast(er.message, 'error')
      if (er.details) setErrors(Object.fromEntries(er.details.map((d) => [d.field, d.message])))
    } finally { setSaving(false) }
  }

  const grid = 'grid gap-6 sm:grid-cols-2 xl:grid-cols-3'
  // In grouped mode a group filter hides the other groups.
  const groupFilter = grouped && cfg.filters?.find((f) => f.optionsFrom === cfg.groupBy.from)
  const shownGroups = (groups || []).filter((g) => !groupFilter || !fv[groupFilter.key] || g[groupFilter.valueKey] === fv[groupFilter.key])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">{cfg.title}</h1>
        <Button onClick={() => open()}>+ New {cfg.singular}</Button>
      </div>

      {view && (
        <div className="rounded-xl bg-sand/40 p-4 text-sm leading-relaxed">
          <p><strong>Where this shows:</strong> {view.where}.</p>
          <p className="mt-1 text-ink/70">Click <strong>Edit</strong> on a card to change it. <strong>Hide from website</strong> removes it from visitors without deleting it. <strong>Delete</strong> removes it for good.
            Changes appear on the website as soon as you save (refresh the page there).</p>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <input type="search" aria-label="Search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} className={`${sel} w-56`} />
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className={sel}>
          <option value="">Visible and hidden</option><option value="published">Visible on website</option><option value="draft">Hidden (drafts)</option></select>
        {cfg.filters?.map((f) => <FilterSelect key={f.key} f={f} value={fv[f.key]} onChange={(v) => setFv({ ...fv, [f.key]: v })} />)}
      </div>

      {error && <p role="alert" className="text-red-700">{error}</p>}
      {loading && <p className="text-sm text-ink/60">Loading…</p>}

      {!loading && grouped && shownGroups.map((g) => {
        const gName = g.name || g.title
        const mine = (data || []).filter((r) => String(idOf(r[cfg.groupBy.field])) === String(g._id))
        return (
          <section key={g._id} className="space-y-3">
            <h2 className="border-b border-sand pb-1 text-xl text-primary">{gName} <span className="text-sm text-ink/50">({mine.length})</span></h2>
            <div className={grid}>
              {mine.map((r) => <ItemCard key={r._id} {...cardProps(r)} />)}
              <AddCard label={cfg.groupBy.add(gName)} onClick={() => open({ [cfg.groupBy.field]: g._id })} />
            </div>
          </section>
        )
      })}

      {!loading && !grouped && (
        <div className={grid}>
          {data?.map((r) => <ItemCard key={r._id} {...cardProps(r)} />)}
          <AddCard label={`Add a new ${cfg.singular}`} onClick={() => open()} />
        </div>
      )}

      <Pagination meta={meta} onChange={setPage} />
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit ? `${edit.id ? 'Edit' : 'New'} ${cfg.singular}` : ''} wide>
        {edit && <ResourceForm resource={resource} fields={cfg.fields} values={edit.values} setValues={(fn) => setEdit((cur) => ({ ...cur, values: typeof fn === 'function' ? fn(cur.values) : fn }))}
          errors={errors} onSubmit={save} submitting={saving} />}
      </Modal>
    </div>
  )
}
