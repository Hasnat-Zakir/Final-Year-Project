import { useEffect, useState } from 'react'
import useFetch from '../../hooks/useFetch'
import useDebounce from '../../hooks/useDebounce'
import Pagination from '../ui/Pagination'
import { CardSkeleton } from '../ui/Skeleton'
import { CardGrid, Empty } from './ContentCard'

const sel = 'rounded-lg border border-sand bg-white px-3 py-2 text-sm'

// Reusable searchable/filterable/paginated public listing.
// filters: [{ key, label, options: [{value,label}] }]; renderItem(item) returns a card.
export default function ListPage({ endpoint, filters = [], numberFilters = [], baseParams = {}, renderItem, searchLabel = 'Search', empty }) {
  const [q, setQ] = useState('')
  const [values, setValues] = useState({})
  const [page, setPage] = useState(1)
  const dq = useDebounce(q)
  const key = JSON.stringify([dq, values, baseParams])
  useEffect(() => setPage(1), [key])
  const { data, meta, loading, error } = useFetch(endpoint, { ...baseParams, ...values, q: dq || undefined, page, limit: 12 })

  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-3">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchLabel} aria-label={searchLabel} className={`${sel} w-full sm:w-64`} />
        {numberFilters.map((f) => (
          <input key={f.key} type="number" min="0" aria-label={f.label} placeholder={f.label} value={values[f.key] ?? ''} onChange={(e) => setValues({ ...values, [f.key]: e.target.value || undefined })} className={`${sel} w-32`} />
        ))}
        {filters.map((f) => (
          <select key={f.key} aria-label={f.label} value={values[f.key] || ''} onChange={(e) => setValues({ ...values, [f.key]: e.target.value || undefined })} className={sel}>
            <option value="">{f.label}</option>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ))}
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {loading ? <CardGrid>{Array.from({ length: 6 }, (_, i) => <CardSkeleton key={i} />)}</CardGrid>
        : !data?.length ? <Empty>{empty}</Empty>
        : <CardGrid>{data.map(renderItem)}</CardGrid>}
      <Pagination meta={meta} onChange={setPage} />
    </div>
  )
}
