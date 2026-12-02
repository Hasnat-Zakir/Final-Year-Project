import useFetch from '../../hooks/useFetch'

const day = (d) => new Date(d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })

// 7-day forecast from Open-Meteo, via our API. Pass `slug` (destination) or `lat`/`lng`.
export default function WeatherCard({ slug, lat, lng, title = 'Weather' }) {
  const url = slug ? `/weather/destination/${slug}` : '/weather'
  const { data, loading, error } = useFetch(url, slug ? undefined : { lat, lng })
  if (loading) return <p className="text-sm text-ink/60">Loading weather…</p>
  if (error) return <p className="text-sm text-ink/60">Weather is unavailable right now.</p>
  return (
    <section aria-label={title} className="rounded-xl border border-sand p-4">
      <h3 className="text-lg">{title}{data.elevationM != null && <span className="ml-2 text-xs text-ink/60">elevation {Math.round(data.elevationM)} m</span>}</h3>
      {data.current && <p className="mt-1 text-sm"><span className="text-2xl">{data.current.icon}</span> <strong>{Math.round(data.current.temperatureC)}°C</strong> {data.current.text} · wind {Math.round(data.current.windKmh)} km/h</p>}
      <ul className="mt-3 grid grid-cols-4 gap-2 text-center text-xs sm:grid-cols-7">
        {data.daily.map((d) => (
          <li key={d.date} className="rounded-lg bg-sand/40 p-2"><p className="font-medium">{day(d.date)}</p><p className="text-xl" title={d.text}>{d.icon}</p>
            <p>{Math.round(d.maxC)}° / {Math.round(d.minC)}°</p><p className="text-ink/60">{d.precipitationMm} mm</p></li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-ink/50">Forecast by Open-Meteo. Mountain weather and road conditions can change quickly; confirm locally before travelling.</p>
    </section>
  )
}
