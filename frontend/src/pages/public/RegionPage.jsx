import { Link, useParams } from 'react-router-dom'
import useFetch from '../../hooks/useFetch'
import Skeleton from '../../components/ui/Skeleton'
import ContentCard, { CardGrid, label } from '../../components/content/ContentCard'
import MiniMap from '../../components/map/MiniMap'
import NotFound from './NotFound'
import ArticleLayout, { Body } from '../../components/content/ArticleLayout'

export default function RegionPage() {
  const { slug } = useParams()
  const { data: r, loading, error } = useFetch(`/regions/${slug}`)
  const { data: places } = useFetch('/destinations', { region: slug, limit: 24 })
  const { data: stories } = useFetch('/culture/articles', { region: slug, limit: 6 })
  if (loading) return <div className="container-page py-10"><Skeleton className="h-10 w-1/3" /></div>
  if (error) return <NotFound />
  return (
    <ArticleLayout
      eyebrow={<Link to="/explore" className="underline">← All destinations</Link>}
      title={r.name} lead={r.summary} images={[r.image, ...(r.images || [])]}
      chips={r.languages?.length > 0 && <p className="mt-3 text-sm text-ink/70">Languages: {r.languages.join(', ')}</p>}
      side={r.lat && <MiniMap lat={r.lat} lng={r.lng} label={r.name} zoom={8} height={220} />}
      below={<>
        {places?.length > 0 && <section className="mt-10"><h2 className="mb-4 text-2xl">Places to visit</h2>
          <CardGrid>{places.map((d) => <ContentCard key={d._id} to={`/destinations/${d.slug}`} image={d.images?.[0]} title={d.name} summary={d.summary} tag={label(d.category)} />)}</CardGrid></section>}
        {stories?.length > 0 && <section className="mt-12"><h2 className="mb-4 text-2xl">Culture of {r.name}</h2>
          <CardGrid>{stories.map((a) => <ContentCard key={a._id} to={`/culture/${a.category.slug}/${a.slug}`} image={a.images?.[0]} title={a.title} summary={a.summary} tag={a.category.name} />)}</CardGrid></section>}
      </>}
    >
      <Body html={r.description} />
    </ArticleLayout>
  )
}
