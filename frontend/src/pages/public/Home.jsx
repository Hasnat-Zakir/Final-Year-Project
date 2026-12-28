import useFetch from '../../hooks/useFetch'
import { SectionRenderer } from '../../components/sections'
import Skeleton from '../../components/ui/Skeleton'
import DestinationStrip from '../../components/sections/DestinationStrip'
import { useSettings } from '../../context/SettingsContext'

export default function Home() {
  const { data, loading, error } = useFetch('/homepage-sections')
  const { settings } = useSettings()

  if (loading) return <div className="container-page space-y-4 pb-10 pt-28"><Skeleton className="h-64 w-full" /><Skeleton className="h-6 w-1/2" /></div>
  if (error) return <p role="alert" className="container-page pb-10 pt-28 text-red-700">Could not load the homepage: {error}</p>
  if (!data.length) {
    return (
      <section className="container-page pb-20 pt-36 text-center">
        <h1 className="text-4xl text-primary">{settings.siteName}</h1>
        {settings.slogan && <p className="mt-3">{settings.slogan}</p>}
      </section>
    )
  }
  return <>{data.map((s, i) => <SectionRenderer key={s._id} section={s} index={i} />)}<DestinationStrip /></>
}
