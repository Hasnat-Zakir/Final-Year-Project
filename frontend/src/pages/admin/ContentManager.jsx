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

// Generic CMS list + editor for any config in contentConfigs.js.
export default function ContentManager({ resource }) {
  const cfg = CONTENT[resource]
  const toast = useToast()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [fv, setFv] = useState({})
  const [page, setPage] = useState(1)
  const dq = useDebounce(q)
  const key = JSON.stringify([resource, dq, status, fv])
  useEffect(() => setPage(1), [key])
  const { data, meta, loading, error, reload } = useFetch(`${cfg.endpoint}/manage`, { ...fv, q: dq || undefined, status: status || undefined, page, limit: 15 })

  const [edit, setEdit] = useState(null) // { id?, values }
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const open = (rec) => { setErrors({}); setEdit({ id: rec?._id, values: toFormValues(cfg.fields, rec) }) }
  const run = async (fn, msg) => { try { await fn(); toast(msg); reload() } catch (e) { toast(e.message, 'error') } }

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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">{cfg.title}</h1>
        <Button onClick={() => open()}>New {cfg.singular}</Button>
      </div>
      <div className="flex flex-wrap gap-3">
        <input type="search" aria-label="Search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} className={`${sel} w-56`} />
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className={sel}>
          <option value="">All statuses</option><option value="published">Published</option><option value="draft">Draft</option></select>
        {cfg.filters?.map((f) => <FilterSelect key={f.key} f={f} value={fv[f.key]} onChange={(v) => setFv({ ...fv, [f.key]: v })} />)}
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-sand/50"><tr>
            <th className="p-3">Name</th>
            {cfg.columns?.map((c) => <th key={c.key} className="p-3 capitalize">{c.key}</th>)}
            <th className="p-3">Status</th><th className="p-3" /></tr></thead>
          <tbody>
            {loading && <tr><td colSpan={9} className="p-3">Loading…</td></tr>}
            {!loading && !data?.length && <tr><td colSpan={9} className="p-6 text-center text-ink/60">Nothing here yet.</td></tr>}
            {data?.map((r) => (
              <tr key={r._id} className="border-t border-sand">
                <td className="p-3 font-medium">{r[cfg.nameKey]}{r.featured && <span className="ml-2 rounded bg-sand px-1.5 text-xs">featured</span>}
                  {r.needsReview && <span className="ml-2 rounded bg-amber-100 px-1.5 text-xs text-amber-800">needs review</span>}</td>
                {cfg.columns?.map((c) => <td key={c.key} className="p-3">{c.render ? c.render(r) : String(r[c.key] ?? '')}</td>)}
                <td className="p-3"><span className={r.status === 'published' ? 'text-primary' : 'text-ink/60'}>{r.status}</span></td>
                <td className="space-x-3 whitespace-nowrap p-3 text-right">
                  <button className="text-secondary" onClick={() => open(r)}>Edit</button>
                  <button className="text-secondary" onClick={() => run(() => client.patch(`${cfg.endpoint}/${r._id}/publish`, { published: r.status !== 'published' }), r.status === 'published' ? 'Unpublished' : 'Published')}>
                    {r.status === 'published' ? 'Unpublish' : 'Publish'}</button>
                  <button className="text-red-700" onClick={() => window.confirm(`Delete "${r[cfg.nameKey]}"?`) && run(() => client.delete(`${cfg.endpoint}/${r._id}`), 'Deleted')}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination meta={meta} onChange={setPage} />
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit ? `${edit.id ? 'Edit' : 'New'} ${cfg.singular}` : ''} wide>
        {edit && <ResourceForm fields={cfg.fields} values={edit.values} setValues={(fn) => setEdit((cur) => ({ ...cur, values: typeof fn === 'function' ? fn(cur.values) : fn }))}
          errors={errors} onSubmit={save} submitting={saving} />}
      </Modal>
    </div>
  )
}
