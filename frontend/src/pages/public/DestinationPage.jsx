import { Link, useParams } from 'react-router-dom'
import useFetch from '../../hooks/useFetch'
import Skeleton from '../../components/ui/Skeleton'
import ContentCard, { CardGrid, label } from '../../components/content/ContentCard'
import MiniMap from '../../components/map/MiniMap'
import WeatherCard from '../../components/engage/WeatherCard'
import NotFound from './NotFound'
import ArticleLayout, { Body, Facts } from '../../components/content/ArticleLayout'


export default function DestinationPage() {
  const { slug } = useParams()
  const { data: d, loading, error } = useFetch(`/destinations/${slug}`)
  if (loading) return <div className="container-page py-10"><Skeleton className="h-10 w-1/3" /></div>
  if (error) return <NotFound />
  return (
    <ArticleLayout
      eyebrow={<>{label(d.category)} · <Link to={`/regions/${d.region.slug}`} className="underline">{d.region.name}</Link></>}
      title={d.name} lead={d.summary} images={d.images}
      below={<>
        {d.nearby?.length > 0 && <section className="mt-10"><h2 className="mb-4 text-2xl">Nearby attractions</h2>
          <CardGrid>{d.nearby.map((n) => <ContentCard key={n._id} to={`/destinations/${n.slug}`} image={n.images?.[0]} title={n.name} summary={n.summary} tag={label(n.category)} />)}</CardGrid></section>}
      </>}
      side={<>
        <MiniMap lat={d.lat} lng={d.lng} label={d.name} height={200} />
        <p className="text-xs text-ink/60">{d.lat.toFixed(4)}, {d.lng.toFixed(4)} · <Link className="text-secondary underline" to={`/map?to=${d.lat},${d.lng},${encodeURIComponent(d.name)}`}>Plan a route here</Link></p>
        <WeatherCard slug={d.slug} title={`Weather at ${d.name}`} />
      </>}
    >
      <Facts items={[{ label: 'Best season', value: d.bestSeason?.map(label).join(', ') }, { label: 'Suggested time', value: d.visitDuration }, { label: 'Getting there', value: d.accessibility }]} />
      <Body html={d.description} />
      {d.culturalSignificance && <section><h2 className="mb-2 text-2xl">Cultural significance</h2><Body html={d.culturalSignificance} /></section>}
    </ArticleLayout>
  )
}
