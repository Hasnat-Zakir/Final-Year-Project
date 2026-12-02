import { Link, useParams } from 'react-router-dom'
import useFetch from '../../hooks/useFetch'
import ListPage from '../../components/content/ListPage'
import ContentCard from '../../components/content/ContentCard'
import Skeleton from '../../components/ui/Skeleton'
import NotFound from '../public/NotFound'
import { Stars } from '../../components/engage/Reviews'

const date = (d) => d && new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })

export function BlogList() {
  return (
    <div className="container-page py-10">
      <h1 className="text-4xl text-primary">Travel blog</h1>
      <p className="mt-2 mb-6 max-w-2xl text-ink/70">Guides, tips and stories from Gilgit-Baltistan.</p>
      <ListPage endpoint="/blog" searchLabel="Search articles" empty="No articles published yet."
        renderItem={(p) => <ContentCard key={p._id} to={`/blog/${p.slug}`} image={p.image} title={p.title} summary={p.summary} tag={date(p.publishedAt)} />} />
    </div>
  )
}

export function BlogPost() {
  const { slug } = useParams()
  const { data: p, loading, error } = useFetch(`/blog/${slug}`)
  if (loading) return <div className="container-page py-10"><Skeleton className="h-10 w-1/3" /></div>
  if (error) return <NotFound />
  return (
    <article>
      {p.image && <img src={p.image} alt="" className="h-72 w-full object-cover sm:h-96" />}
      <div className="container-page max-w-3xl py-10">
        <p className="text-sm"><Link to="/blog" className="text-secondary">← Blog</Link></p>
        <h1 className="mt-1 text-4xl text-primary">{p.title}</h1>
        <p className="mt-1 text-sm text-ink/60">{p.authorName && `${p.authorName} · `}{date(p.publishedAt)}</p>
        {p.tags?.length > 0 && <ul className="mt-2 flex flex-wrap gap-2">{p.tags.map((t) => <li key={t} className="rounded-full bg-sand px-3 py-1 text-xs">{t}</li>)}</ul>}
        <div className="mt-6 space-y-4 leading-relaxed" dangerouslySetInnerHTML={{ __html: p.body }} />
      </div>
    </article>
  )
}

export function FaqPage() {
  const { data, loading } = useFetch('/faqs', { limit: 100 })
  const groups = (data || []).reduce((m, f) => { (m[f.group || 'General'] ??= []).push(f); return m }, {})
  return (
    <div className="container-page max-w-3xl py-10">
      <h1 className="text-4xl text-primary">Frequently asked questions</h1>
      {loading ? <Skeleton className="mt-6 h-32 w-full" /> : !data?.length ? <p className="mt-6 text-ink/70">No questions have been published yet.</p> : Object.entries(groups).map(([g, items]) => (
        <section key={g} className="mt-8"><h2 className="mb-3 text-2xl">{g}</h2>
          {items.map((f) => (
            <details key={f._id} className="card mb-2 p-4"><summary className="cursor-pointer font-medium">{f.question}</summary>
              <div className="mt-2 text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: f.answer }} /></details>))}
        </section>))}
    </div>
  )
}

export function TestimonialsPage() {
  const { data, loading } = useFetch('/testimonials', { limit: 50 })
  return (
    <div className="container-page py-10">
      <h1 className="text-4xl text-primary">Traveller stories</h1>
      {loading ? <Skeleton className="mt-6 h-32 w-full" /> : !data?.length ? <p className="mt-6 text-ink/70">No stories have been published yet.</p> : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.map((t) => (
          <li key={t._id} className="card p-5">
            {t.rating && <Stars value={t.rating} />}
            <blockquote className="mt-2 text-sm leading-relaxed">“{t.quote}”</blockquote>
            <div className="mt-3 flex items-center gap-3">{t.image && <img src={t.image} alt="" className="h-10 w-10 rounded-full object-cover" />}
              <p className="text-sm font-medium">{t.name}<span className="block text-xs font-normal text-ink/60">{t.location}</span></p></div>
          </li>))}</ul>)}
    </div>
  )
}
