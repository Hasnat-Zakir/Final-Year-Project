import { useParams } from 'react-router-dom'
import useFetch from '../../hooks/useFetch'
import Skeleton from '../../components/ui/Skeleton'
import NotFound from './NotFound'

// Body HTML is sanitised server-side (xss whitelist) before it is stored.
export default function CmsPage() {
  const { slug } = useParams()
  const { data, loading, error } = useFetch(`/pages/slug/${slug}`)
  if (loading) return <div className="container-page py-10"><Skeleton className="h-8 w-1/3" /></div>
  if (error) return <NotFound />
  return (
    <article className="container-page max-w-3xl py-12">
      <h1 className="mb-6 text-4xl text-primary">{data.title}</h1>
      <div className="space-y-4 leading-relaxed [&_a]:text-secondary [&_a]:underline [&_h2]:mt-6 [&_h2]:text-2xl [&_img]:rounded-xl [&_ul]:list-disc [&_ul]:pl-5" dangerouslySetInnerHTML={{ __html: data.body }} />
    </article>
  )
}
