import { Link } from 'react-router-dom'
import useFetch from '../../hooks/useFetch'
import ListPage from '../../components/content/ListPage'
import ContentCard, { label } from '../../components/content/ContentCard'

const CATEGORIES = ['valley', 'lake', 'fort', 'pass', 'national_park', 'waterfall', 'peak', 'meadow', 'village', 'museum', 'viewpoint', 'resort', 'other']
const SEASONS = ['spring', 'summer', 'autumn', 'winter']

export default function ExplorePage() {
  const { data: regions } = useFetch('/regions', { limit: 50 })
  return (
    <div className="container-page py-10">
      <h1 className="text-4xl text-primary">Explore Gilgit-Baltistan</h1>
      <p className="mt-2 max-w-2xl text-ink/70">Valleys, lakes, forts and mountain passes across eleven regions.</p>
      {regions?.length > 0 && (
        <nav aria-label="Regions" className="my-6 flex flex-wrap gap-2">
          {regions.map((r) => <Link key={r._id} to={`/regions/${r.slug}`} className="rounded-full border border-sand bg-white px-4 py-1.5 text-sm hover:border-primary hover:text-primary">{r.name}</Link>)}
        </nav>
      )}
      <ListPage
        endpoint="/destinations" searchLabel="Search destinations" empty="No destinations match your filters."
        filters={[
          { key: 'region', label: 'All regions', options: (regions || []).map((r) => ({ value: r.slug, label: r.name })) },
          { key: 'category', label: 'All types', options: CATEGORIES.map((c) => ({ value: c, label: label(c) })) },
          { key: 'season', label: 'Any season', options: SEASONS.map((s) => ({ value: s, label: label(s) })) },
        ]}
        renderItem={(d) => <ContentCard key={d._id} to={`/destinations/${d.slug}`} image={d.images?.[0]} title={d.name} summary={d.summary} tag={`${label(d.category)} · ${d.region?.name}`} />}
      />
    </div>
  )
}
