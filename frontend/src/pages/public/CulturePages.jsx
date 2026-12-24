import { Link, useParams } from 'react-router-dom'
import useFetch from '../../hooks/useFetch'
import Skeleton, { CardSkeleton } from '../../components/ui/Skeleton'
import ListPage from '../../components/content/ListPage'
import ContentCard, { CardGrid, Empty } from '../../components/content/ContentCard'
import NotFound from './NotFound'
import ArticleLayout, { Body, Facts } from '../../components/content/ArticleLayout'
import Slideshow from '../../components/content/Slideshow'

// Cultural groups with their own language/traditions; used as an optional filter.
const COMMUNITIES = ['shina', 'balti', 'burusho', 'wakhi', 'khowar']

export function CultureHome() {
  const { data: cats, loading } = useFetch('/culture/categories', { limit: 50 })
  const { data: featured } = useFetch('/culture/articles', { featured: true, limit: 6 })
  return (
    <div className="container-page py-10">
      <h1 className="text-4xl text-primary">Culture &amp; Traditions</h1>
      <p className="mt-2 max-w-2xl text-ink/70">Gilgit-Baltistan is home to several communities, each with its own language, dress, food and customs.</p>
      <section className="mt-8">
        {loading ? <CardGrid>{Array.from({ length: 6 }, (_, i) => <CardSkeleton key={i} />)}</CardGrid>
          : !cats?.length ? <Empty /> : <CardGrid>{cats.map((c) => <ContentCard key={c._id} to={`/culture/${c.slug}`} image={c.image} images={c.images} title={c.name} summary={c.description} />)}</CardGrid>}
      </section>
      {featured?.length > 0 && <section className="mt-12"><h2 className="mb-4 text-2xl">Featured stories</h2>
        <CardGrid>{featured.map((a) => <ContentCard key={a._id} to={`/culture/${a.category.slug}/${a.slug}`} image={a.images?.[0]} title={a.title} summary={a.summary} tag={a.category.name} />)}</CardGrid></section>}
    </div>
  )
}

export function CultureCategory() {
  const { category } = useParams()
  const { data: cat, loading, error } = useFetch(`/culture/categories/${category}`)
  const { data: regions } = useFetch('/regions', { limit: 50 })
  if (loading) return <div className="container-page py-10"><Skeleton className="h-10 w-1/3" /></div>
  if (error) return <NotFound />
  return (
    <div className="container-page py-10">
      <p className="text-sm"><Link to="/culture" className="text-secondary">Culture</Link></p>
      <div className="mb-8 grid items-center gap-6 lg:grid-cols-2">
        <div>
          <h1 className="text-4xl text-primary">{cat.name}</h1>
          {cat.description && <p className="mt-3 text-lg leading-relaxed text-ink/75">{cat.description}</p>}
        </div>
        {(cat.images?.length > 0 || cat.image) && <Slideshow items={cat.images?.length ? cat.images : [cat.image]} alt={cat.name} interval={4000} className="aspect-[16/10] rounded-2xl shadow-xl" />}
      </div>
      <ListPage
        endpoint="/culture/articles" baseParams={{ category }} searchLabel={`Search ${cat.name.toLowerCase()}`} empty="No entries published in this category yet."
        filters={[
          { key: 'region', label: 'All regions', options: (regions || []).map((r) => ({ value: r.slug, label: r.name })) },
          { key: 'community', label: 'All communities', options: COMMUNITIES.map((c) => ({ value: c, label: c[0].toUpperCase() + c.slice(1) })) },
        ]}
        renderItem={(a) => <ContentCard key={a._id} to={`/culture/${category}/${a.slug}`} image={a.images?.[0]} title={a.title} summary={a.summary} tag={a.communities?.join(', ')} />}
      />
    </div>
  )
}

export function CultureArticle() {
  const { category, slug } = useParams()
  const { data: a, loading, error } = useFetch(`/culture/articles/${slug}`)
  if (loading) return <div className="container-page py-10"><Skeleton className="h-10 w-1/3" /></div>
  if (error || a.category.slug !== category) return <NotFound />
  return (
    <ArticleLayout
      eyebrow={<><Link to="/culture" className="underline">Culture</Link> / <Link to={`/culture/${category}`} className="underline">{a.category.name}</Link></>}
      title={a.title} lead={a.summary} images={a.images}
      chips={<div className="mt-4 flex flex-wrap gap-2 text-xs">
        {a.communities?.map((c) => <span key={c} className="rounded-full bg-sand px-3 py-1 capitalize">{c}</span>)}
        {a.regions?.map((r) => <Link key={r._id} to={`/regions/${r.slug}`} className="rounded-full border border-sand px-3 py-1 hover:border-primary">{r.name}</Link>)}
      </div>}
    >
      <Facts items={a.facts || []} />
      <Body html={a.body} />
      {a.sources && <p className="border-t border-sand pt-3 text-xs text-ink/60">Sources: {a.sources}</p>}
    </ArticleLayout>
  )
}
