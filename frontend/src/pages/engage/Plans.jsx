import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import { useToast } from '../../components/ui/Toast'
import WeatherCard from '../../components/engage/WeatherCard'
import BudgetCalculator from '../../components/engage/BudgetCalculator'
import { money, niceLabel, fmtDate } from '../../constants/accommodation'

const thumb = (src, alt) => src
  ? <img src={src} alt={alt} className="h-16 w-20 flex-none rounded-lg object-cover" loading="lazy" />
  : <span className="h-16 w-20 flex-none rounded-lg bg-mist" aria-hidden="true" />

export function PlanList() {
  const toast = useToast()
  const nav = useNavigate()
  const { data, loading, reload } = useFetch('/plans')
  const { data: tours } = useFetch('/packages', { limit: 12 })
  const [copying, setCopying] = useState('')
  const fromTour = async (t) => {
    setCopying(t.slug)
    try { nav(`/dashboard/plans/${(await client.post(`/plans/from-package/${t.slug}`)).data._id}`); toast('Itinerary copied into your planner') } catch (e) { toast(e.message, 'error') } finally { setCopying('') }
  }
  const create = async () => {
    const title = window.prompt('Name your trip plan:', 'My Gilgit-Baltistan trip')
    if (!title?.trim()) return
    try { nav(`/dashboard/plans/${(await client.post('/plans', { title, days: [{ title: 'Day 1', stops: [] }] })).data._id}`) } catch (e) { toast(e.message, 'error') }
  }
  const remove = async (p) => { if (window.confirm(`Delete "${p.title}"?`)) try { await client.delete(`/plans/${p._id}`); reload() } catch (e) { toast(e.message, 'error') } }
  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-2xl">Trip planner</h1><Button onClick={create}>New blank plan</Button></div>
      <p className="text-sm text-ink/70">Build a day-by-day itinerary from our destinations, choose where to stay each night, estimate driving distances, check the weather and budget your trip. Plans are private to you.</p>
      {loading ? <p>Loading…</p> : !data?.length ? <p className="card p-6 text-ink/70">No plans yet.</p> : data.map((p) => (
        <div key={p._id} className="card flex flex-wrap items-center gap-3 p-4"><div className="min-w-0 flex-1"><Link to={`/dashboard/plans/${p._id}`} className="font-medium text-primary">{p.title}</Link>
          <p className="text-sm text-ink/70">{p.dayCount} day(s) · {p.stopCount} stop(s) · {p.travellers} traveller(s)</p></div>
          <button className="text-sm text-red-700" onClick={() => remove(p)}>Delete</button></div>))}

      {tours?.length > 0 && <section className="pt-4">
        <h2 className="text-xl">Or start from a ready-made itinerary</h2>
        <p className="mb-3 text-sm text-ink/70">Copy a tour's day-by-day plan, with a suggested stay for each night, then change anything you like. You can travel on your own with it, or book the guided tour.</p>
        <div className="grid gap-3 sm:grid-cols-2">{tours.map((t) => (
          <div key={t._id} className="card flex gap-3 p-3">{thumb(t.images?.[0], '')}
            <div className="min-w-0 flex-1"><Link to={`/packages/${t.slug}`} className="font-medium text-primary">{t.title}</Link>
              <p className="text-xs text-ink/60">{t.durationDays} days · from {money(t.price)} per person on the tour</p>
              <button type="button" disabled={!!copying} onClick={() => fromTour(t)} className="mt-1 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-navy disabled:opacity-60">{copying === t.slug ? 'Copying…' : 'Use this itinerary'}</button></div></div>))}</div>
      </section>}
    </div>
  )
}

export function PlanEditor() {
  const { id } = useParams()
  const toast = useToast()
  const { data: plan, loading, error } = useFetch(`/plans/${id}`)
  const { data: places } = useFetch('/map/points', { types: 'destination' })
  const { data: stays } = useFetch('/properties', { limit: 50, sort: 'priceFrom' })
  const [draft, setDraft] = useState(null)
  const [routes, setRoutes] = useState(null)
  const [busy, setBusy] = useState(false)
  const [wx, setWx] = useState('')

  // Local working copy, initialised once the plan has loaded.
  const cur = draft || (plan && { title: plan.title, startDate: plan.startDate?.slice(0, 10) || '', travellers: plan.travellers, notes: plan.notes || '',
    days: plan.days.map((d) => ({ title: d.title, stay: d.stay?._id || '', stops: d.stops.map((s) => ({ destination: s.destination._id, name: s.destination.name, slug: s.destination.slug, lat: s.destination.lat, lng: s.destination.lng, note: s.note || '' })) })) })
  if (loading) return <p>Loading…</p>
  if (error) return <p role="alert" className="text-red-700">{error}</p>
  const upd = (fn) => setDraft((d) => { const base = d || cur; const next = structuredClone(base); fn(next); return next })
  const addStop = (di, pid) => { const p = places.find((x) => x.id === pid); if (p) { upd((c) => c.days[di].stops.push({ destination: p.id, name: p.name, slug: p.slug, lat: p.lat, lng: p.lng, note: '' })); setRoutes(null) } }
  const stayOf = (sid) => (stays || []).find((x) => x._id === sid)
  const swap = (di, i, d) => upd((c) => { const s = c.days[di].stops; const j = i + d; if (j >= 0 && j < s.length) [s[i], s[j]] = [s[j], s[i]] }); 

  const save = async () => {
    setBusy(true)
    try {
      await client.patch(`/plans/${id}`, { title: cur.title, ...(cur.startDate && { startDate: cur.startDate }), travellers: Number(cur.travellers) || 1, notes: cur.notes,
        days: cur.days.map((d) => ({ title: d.title, stay: d.stay || null, stops: d.stops.map((s) => ({ destination: s.destination, note: s.note })) })) })
      toast('Plan saved')
    } catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }
  const estimate = async () => {
    setBusy(true)
    try {
      const out = []
      for (const d of cur.days) {
        out.push(d.stops.length > 1 ? (await client.post('/map/route', { waypoints: d.stops.map(({ lat, lng }) => ({ lat, lng })) })).data : null)
      }
      setRoutes(out)
    } catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }
  const km = routes ? Math.round(routes.reduce((s, r) => s + (r?.distanceKm || 0), 0)) : 0
  const stops = cur.days.flatMap((d) => d.stops)
  const uniqueStops = [...new Map(stops.map((s) => [s.slug, s])).values()]
  // Nights are every day but the last; their stay prices feed the budget.
  const stayPrices = cur.days.slice(0, -1).map((d) => stayOf(d.stay)?.priceFrom || 0)

  return (
    <div className="max-w-4xl space-y-5">
      <p className="text-sm"><Link to="/dashboard/plans" className="text-secondary">← My plans</Link></p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Input className="sm:col-span-2" label="Plan name" value={cur.title} onChange={(e) => upd((c) => { c.title = e.target.value })} />
        <Input label="Travellers" type="number" min="1" value={cur.travellers} onChange={(e) => upd((c) => { c.travellers = e.target.value })} />
        <Input label="Start date (optional)" type="date" value={cur.startDate} onChange={(e) => upd((c) => { c.startDate = e.target.value })} />
      </div>

      {cur.days.map((d, di) => (
        <section key={di} className="card p-4">
          <div className="flex items-center gap-2"><span className="font-bold text-primary">Day {di + 1}</span>
            <input aria-label={`Day ${di + 1} title`} value={d.title} onChange={(e) => upd((c) => { c.days[di].title = e.target.value })} className="flex-1 rounded border border-sand px-2 py-1 text-sm" placeholder="Title (e.g. Karimabad)" />
            <button className="text-sm text-red-700" onClick={() => { upd((c) => c.days.splice(di, 1)); setRoutes(null) }}>Remove day</button></div>
          <ol className="mt-3 space-y-2">{d.stops.map((s, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2 text-sm"><span className="w-5 font-bold">{i + 1}</span><span className="min-w-32 font-medium">{s.name}</span>
              <input aria-label={`Note for ${s.name}`} value={s.note} onChange={(e) => upd((c) => { c.days[di].stops[i].note = e.target.value })} placeholder="Note" className="min-w-32 flex-1 rounded border border-sand px-2 py-1" />
              <button aria-label="Move up" onClick={() => { swap(di, i, -1); setRoutes(null) }}>↑</button><button aria-label="Move down" onClick={() => { swap(di, i, 1); setRoutes(null) }}>↓</button>
              <button aria-label={`Remove ${s.name}`} className="text-red-700" onClick={() => { upd((c) => c.days[di].stops.splice(i, 1)); setRoutes(null) }}>✕</button></li>))}</ol>
          <select aria-label={`Add destination to day ${di + 1}`} value="" onChange={(e) => addStop(di, e.target.value)} className="mt-3 rounded-lg border border-sand bg-white px-3 py-2 text-sm">
            <option value="">+ Add a destination…</option>{(places || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-sand pt-3 text-sm">
            <label htmlFor={`stay-${di}`} className="font-medium">{di === cur.days.length - 1 && cur.days.length > 1 ? 'Stay (last day, usually not needed)' : 'Stay tonight'}</label>
            <select id={`stay-${di}`} value={d.stay || ''} onChange={(e) => upd((c) => { c.days[di].stay = e.target.value })} className="min-w-56 rounded-lg border border-sand bg-white px-3 py-1.5 text-sm">
              <option value="">No stay chosen</option>
              {Object.entries((stays || []).reduce((g, s) => { (g[s.region?.name || 'Other'] ||= []).push(s); return g }, {})).sort(([a], [b]) => a.localeCompare(b)).map(([r, list]) => (
                <optgroup key={r} label={r}>{list.map((s) => <option key={s._id} value={s._id}>{s.name} · {niceLabel(s.type)} · from {money(s.priceFrom)}</option>)}</optgroup>))}
            </select>
            {stayOf(d.stay) && <Link to={`/stay/${stayOf(d.stay).slug}`} target="_blank" className="text-xs text-secondary underline">View rooms & book ↗</Link>}
          </div>
          {routes?.[di] && <p className="mt-2 text-sm text-ink/70">Driving: <strong>{routes[di].distanceKm} km</strong>, about {Math.floor(routes[di].durationMin / 60)} h {routes[di].durationMin % 60} min</p>}
        </section>))}

      <div className="flex flex-wrap gap-3">
        <button className="rounded-lg border border-sand px-3 py-2 text-sm" onClick={() => upd((c) => c.days.push({ title: '', stops: [] }))} disabled={cur.days.length >= 30}>Add day</button>
        <Button onClick={save} loading={busy}>Save plan</Button>
        <button className="rounded-lg border border-sand px-3 py-2 text-sm" onClick={estimate} disabled={busy}>Estimate driving distances</button>
        {routes && <span className="self-center text-sm">Total driving: <strong>{km} km</strong></span>}
      </div>
      <p className="text-xs text-ink/60">Save before leaving. Distances come from OSRM and are estimates; mountain roads may be closed by weather.</p>

      {uniqueStops.length > 0 && <section><h2 className="mb-2 text-xl">Weather</h2>
        <select aria-label="Weather for" value={wx || uniqueStops[0].slug} onChange={(e) => setWx(e.target.value)} className="mb-2 rounded-lg border border-sand bg-white px-3 py-2 text-sm">{uniqueStops.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select>
        <WeatherCard key={wx || uniqueStops[0].slug} slug={wx || uniqueStops[0].slug} /></section>}

      <Suggestions destIds={[...new Set(stops.map((s) => s.destination))]} />

      <BudgetCalculator key={`${km}-${stayPrices.join(',')}-${cur.days.length}-${cur.travellers}`} initial={{ days: cur.days.length || 1, travellers: Number(cur.travellers) || 1, km: km || '', stayPrices }} />
    </div>
  )
}

// Stays in the regions the plan visits and guided tours that include its destinations.
function Suggestions({ destIds }) {
  const { data } = useFetch(destIds.length ? '/planner/suggestions' : null, { destinations: destIds.join(',') })
  if (!data || (!data.stays.length && !data.packages.length)) return null
  return (
    <section className="grid gap-4 lg:grid-cols-2">
      {data.stays.length > 0 && <div className="card p-4">
        <h2 className="text-xl">Where to stay near your stops</h2>
        <p className="mb-3 text-xs text-ink/60">Cheapest first. Choose one under "Stay tonight" for each day, then book the room from its page.</p>
        <ul className="space-y-3">{data.stays.slice(0, 6).map((s) => (
          <li key={s._id} className="flex gap-3">{thumb(s.images?.[0], '')}
            <div className="min-w-0"><Link to={`/stay/${s.slug}`} className="font-medium text-primary">{s.name}</Link>
              <p className="text-xs text-ink/60">{niceLabel(s.type)} · {s.region?.name} · from <strong>{money(s.priceFrom)}</strong>/night</p>
              {s.summary && <p className="line-clamp-2 text-xs text-ink/70">{s.summary}</p>}</div></li>))}</ul>
      </div>}
      {data.packages.length > 0 && <div className="card p-4">
        <h2 className="text-xl">Prefer a guided tour?</h2>
        <p className="mb-3 text-xs text-ink/60">Upcoming tours from verified agencies that visit the places in your plan.</p>
        <ul className="space-y-3">{data.packages.map((t) => (
          <li key={t._id} className="flex gap-3">{thumb(t.images?.[0], '')}
            <div className="min-w-0"><Link to={`/packages/${t.slug}`} className="font-medium text-primary">{t.title}</Link>
              <p className="text-xs text-ink/60">{t.durationDays} days · departs {fmtDate(t.departureDate)} · <strong>{money(t.price)}</strong> per person · {t.availableSeats} seats left</p>
              <p className="text-xs text-ink/60">by {t.agency?.name} · covers {t.matches} of your stop{t.matches === 1 ? '' : 's'}</p></div></li>))}</ul>
      </div>}
    </section>
  )
}
