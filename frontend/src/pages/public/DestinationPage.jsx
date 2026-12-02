import { Link, useParams } from 'react-router-dom'
import useFetch from '../../hooks/useFetch'
import Skeleton from '../../components/ui/Skeleton'
import ContentCard, { CardGrid, label } from '../../components/content/ContentCard'
import MiniMap from '../../components/map/MiniMap'
import WeatherCard from '../../components/engage/WeatherCard'
import NotFound from './NotFound'

const Fact = ({ k, v }) => v ? <div><dt className="text-xs uppercase tracking-wide text-ink/60">{k}</dt><dd className="mt-0.5">{v}</dd></div> : null
const Html = ({ html }) => <div className="max-w-3xl space-y-4 leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />

export default function DestinationPage() {
  const { slug } = useParams()
  const { data: d, loading, error } = useFetch(`/destinations/${slug}`)
  if (loading) return <div className="container-page py-10"><Skeleton className="h-10 w-1/3" /></div>
  if (error) return <NotFound />
  return (
    <div>
      {d.images?.[0] && <img src={d.images[0]} alt={d.name} className="h-72 w-full object-cover sm:h-96" />}
      <div className="container-page py-10">
        <p className="text-sm text-secondary">{label(d.category)} · <Link to={`/regions/${d.region.slug}`} className="underline">{d.region.name}</Link></p>
        <h1 className="mt-1 text-4xl text-primary">{d.name}</h1>
        {d.summary && <p className="mt-3 max-w-2xl text-lg">{d.summary}</p>}

        <dl className="my-8 grid gap-4 rounded-xl bg-sand/40 p-5 sm:grid-cols-3">
          <Fact k="Best season" v={d.bestSeason?.map(label).join(', ')} />
          <Fact k="Suggested time" v={d.visitDuration} />
          <Fact k="Getting there" v={d.accessibility} />
        </dl>

        {d.description && <Html html={d.description} />}
        {d.culturalSignificance && <section className="mt-8"><h2 className="mb-2 text-2xl">Cultural significance</h2><Html html={d.culturalSignificance} /></section>}

        {d.images?.length > 1 && <section className="mt-8"><h2 className="mb-3 text-2xl">Gallery</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{d.images.slice(1).map((src) => <img key={src} src={src} alt="" loading="lazy" className="h-40 w-full rounded-lg object-cover" />)}</div></section>}

        <section className="mt-10"><h2 className="mb-3 text-2xl">Location</h2>
          <MiniMap lat={d.lat} lng={d.lng} label={d.name} />
          <p className="mt-2 text-xs text-ink/60">{d.lat.toFixed(4)}, {d.lng.toFixed(4)} · <Link className="text-secondary underline" to={`/map?to=${d.lat},${d.lng},${encodeURIComponent(d.name)}`}>Plan a route here</Link></p></section>

        <section className="mt-8"><WeatherCard slug={d.slug} title={`Weather at ${d.name}`} /></section>

        {d.nearby?.length > 0 && <section className="mt-12"><h2 className="mb-4 text-2xl">Nearby attractions</h2>
          <CardGrid>{d.nearby.map((n) => <ContentCard key={n._id} to={`/destinations/${n.slug}`} image={n.images?.[0]} title={n.name} summary={n.summary} tag={label(n.category)} />)}</CardGrid></section>}
      </div>
    </div>
  )
}
