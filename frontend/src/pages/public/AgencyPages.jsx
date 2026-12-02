import { Link, useParams } from 'react-router-dom'
import Reviews from '../../components/engage/Reviews'
import useFetch from '../../hooks/useFetch'
import ListPage from '../../components/content/ListPage'
import ContentCard, { CardGrid, label } from '../../components/content/ContentCard'
import Skeleton from '../../components/ui/Skeleton'
import { AGENCY_SERVICES } from '../../constants/agency'
import { PackageCard } from './PackagePages'
import NotFound from './NotFound'

export const VerifiedBadge = () => <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-800">✓ Verified</span>

export function AgencyList() {
  const { data: regions } = useFetch('/regions', { limit: 50 })
  return (
    <div className="container-page py-10">
      <h1 className="text-4xl text-primary">Travel agencies</h1>
      <p className="mt-2 mb-6 max-w-2xl text-ink/70">Every agency listed here has been verified by our team.</p>
      <ListPage endpoint="/agencies" searchLabel="Search agencies" empty="No agencies found."
        filters={[{ key: 'service', label: 'Any service', options: AGENCY_SERVICES }, { key: 'region', label: 'All regions', options: (regions || []).map((r) => ({ value: r.slug, label: r.name })) }]}
        renderItem={(a) => <ContentCard key={a._id} to={`/agencies/${a.slug}`} image={a.logo} title={a.name} summary={a.summary} tag={a.services?.slice(0, 3).map(label).join(' · ')} />} />
    </div>
  )
}

export function AgencyDetail() {
  const { slug } = useParams()
  const { data: a, loading, error } = useFetch(`/agencies/${slug}`)
  const { data: pkgs } = useFetch('/packages', { agency: slug, limit: 12 })
  if (loading) return <div className="container-page py-10"><Skeleton className="h-10 w-1/3" /></div>
  if (error) return <NotFound />
  const c = a.contact || {}
  return (
    <div className="container-page py-10">
      <div className="flex flex-wrap items-center gap-4">
        {a.logo && <img src={a.logo} alt="" className="h-20 w-20 rounded-xl border border-sand object-contain" />}
        <div><h1 className="text-4xl text-primary">{a.name}</h1><div className="mt-1 flex items-center gap-2"><VerifiedBadge />{a.region && <span className="text-sm text-ink/70">{a.region.name}</span>}</div></div>
      </div>
      {a.summary && <p className="mt-4 max-w-2xl text-lg">{a.summary}</p>}
      {a.services?.length > 0 && <ul className="mt-4 flex flex-wrap gap-2">{a.services.map((s) => <li key={s} className="rounded-full bg-sand px-3 py-1 text-sm">{label(s)}</li>)}</ul>}
      {a.description && <div className="mt-6 max-w-3xl space-y-4 leading-relaxed" dangerouslySetInnerHTML={{ __html: a.description }} />}
      <section className="mt-8"><h2 className="mb-2 text-2xl">Contact</h2>
        <ul className="space-y-1 text-sm">
          {a.address && <li>{a.address}</li>}
          {c.phone && <li>Phone: <a className="text-secondary" href={`tel:${c.phone}`}>{c.phone}</a></li>}
          {c.whatsapp && <li>WhatsApp: {c.whatsapp}</li>}
          {c.email && <li>Email: <a className="text-secondary" href={`mailto:${c.email}`}>{c.email}</a></li>}
          {c.website && <li><a className="text-secondary" href={c.website} target="_blank" rel="noopener noreferrer">Website</a></li>}
        </ul></section>
      <section className="mt-10"><h2 className="mb-4 text-2xl">Upcoming tours</h2>
        {pkgs?.length ? <CardGrid>{pkgs.map((p) => <PackageCard key={p._id} p={p} />)}</CardGrid> : <p className="text-ink/60">No upcoming tours published yet.</p>}</section>
      <Reviews targetType="agency" target={a._id} />
      <p className="mt-8"><Link to="/agencies" className="text-secondary">← All agencies</Link></p>
    </div>
  )
}
