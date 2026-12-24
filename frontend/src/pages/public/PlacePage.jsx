import { Link, useParams } from 'react-router-dom'
import { FiPhone, FiExternalLink } from 'react-icons/fi'
import useFetch from '../../hooks/useFetch'
import Skeleton from '../../components/ui/Skeleton'
import ArticleLayout, { Body } from '../../components/content/ArticleLayout'
import MiniMap from '../../components/map/MiniMap'
import { PLACE_KIND_META, kindOf } from '../../components/map/placeKinds'
import NotFound from './NotFound'

// Public page for an admin-added map place (hotel, hiking area, natural area...).
export default function PlacePage() {
  const { slug } = useParams()
  const { data: p, loading, error } = useFetch(`/map-places/${slug}`)
  if (loading) return <div className="container-page py-10"><Skeleton className="h-10 w-1/3" /></div>
  if (error) return <NotFound />
  const [label, Icon] = PLACE_KIND_META[kindOf(p.kind)]
  return (
    <ArticleLayout
      eyebrow={<span className="flex items-center gap-2"><Icon className="text-amber-700" />{label.replace(/s$/, '')}{p.region && <> · <Link to={`/regions/${p.region.slug}`} className="underline">{p.region.name}</Link></>}</span>}
      title={p.name} lead={p.summary} images={p.images}
      side={<>
        <MiniMap lat={p.lat} lng={p.lng} label={p.name} height={200} />
        <p className="text-xs text-ink/60"><Link className="text-secondary underline" to={`/map?to=${p.lat},${p.lng},${encodeURIComponent(p.name)}`}>Plan a route here</Link></p>
      </>}
    >
      {(p.phone || p.website) && (
        <div className="flex flex-wrap gap-3">
          {p.phone && <a href={`tel:${p.phone}`} className="inline-flex items-center gap-2 rounded-full border border-sand bg-white px-4 py-2 text-sm font-medium text-primary shadow-sm hover:border-primary"><FiPhone />{p.phone}</a>}
          {p.website && <a href={p.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-navy shadow-sm">Website / booking <FiExternalLink /></a>}
        </div>
      )}
      <Body html={p.description} />
    </ArticleLayout>
  )
}
