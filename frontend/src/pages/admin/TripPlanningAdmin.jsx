import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import { useToast } from '../../components/ui/Toast'
import { money, niceLabel } from '../../constants/accommodation'
import ContentManager from './ContentManager'

const TABS = [['routes', 'Trip routes'], ['rates', 'Prices & rates'], ['stays', 'Hotel prices']]

// Admin "Trip planning": everything the public budget planner (/plan-trip) uses, in one place.
export default function TripPlanningAdmin() {
  const [tab, setTab] = useState('routes')
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl">Trip planning</h1>
        <p className="mt-1 text-sm text-ink/70">Travellers enter their budget, days and interests on <Link to="/plan-trip" target="_blank" className="text-secondary underline">Plan my trip ↗</Link>.
          The planner prices your <strong>trip routes</strong> with the <strong>rates</strong> and live <strong>hotel prices</strong> below, so when prices go up or down, change them here and every plan updates.</p>
      </div>
      <div role="tablist" className="flex flex-wrap gap-2">{TABS.map(([k, l]) => (
        <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
          className={`rounded-full px-4 py-1.5 text-sm font-semibold ${tab === k ? 'bg-primary text-white' : 'border border-sand bg-white text-ink/80'}`}>{l}</button>))}</div>
      {tab === 'routes' && <ContentManager resource="tripRoutes" />}
      {tab === 'rates' && <Rates />}
      {tab === 'stays' && <StayPrices />}
    </div>
  )
}

const num = (v) => (v === '' ? '' : Number(v))

function Rates() {
  const toast = useToast()
  const { data, loading, reload } = useFetch('/planner/settings')
  const [v, setV] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (data) setV(structuredClone(data)) }, [data])
  if (loading || !v) return <p>Loading…</p>
  const up = (fn) => setV((cur) => { const n = structuredClone(cur); fn(n); return n })
  const save = async () => {
    setBusy(true)
    try {
      const { styles, vehicles, arrival, peoplePerRoom, bufferPercent, stayRadiusKm, note } = v
      await client.patch('/planner/settings', { styles, vehicles: vehicles.filter((x) => x.name.trim()), arrival: arrival.filter((x) => x.label.trim()), peoplePerRoom: Number(peoplePerRoom), bufferPercent: Number(bufferPercent), stayRadiusKm: Number(stayRadiusKm), note })
      toast('Rates saved - plans now use the new prices'); reload()
    } catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }
  return (
    <div className="max-w-5xl space-y-5">
      <section className="card p-5">
        <h2 className="text-xl">Travel styles</h2>
        <p className="mb-3 text-sm text-ink/60">Every route is priced in these three styles. Economy picks the cheapest hotel near each stop, Comfort the most expensive, Standard the one in the middle.</p>
        <div className="grid gap-4 md:grid-cols-3">{v.styles.map((s, i) => (
          <div key={s.key} className="space-y-2 rounded-xl border border-sand p-3">
            <Input label="Name" value={s.label} onChange={(e) => up((n) => { n.styles[i].label = e.target.value })} />
            <Input label="Description" value={s.description} onChange={(e) => up((n) => { n.styles[i].description = e.target.value })} />
            <Input label="Food per person per day (PKR)" type="number" min="0" value={s.foodPerPersonPerDay} onChange={(e) => up((n) => { n.styles[i].foodPerPersonPerDay = num(e.target.value) })} />
            <Input label="Entry fees & activities per person per day (PKR)" type="number" min="0" value={s.activitiesPerPersonPerDay} onChange={(e) => up((n) => { n.styles[i].activitiesPerPersonPerDay = num(e.target.value) })} />
          </div>))}</div>
      </section>

      <section className="card p-5">
        <h2 className="text-xl">Transport</h2>
        <p className="mb-3 text-sm text-ink/60">The planner picks the cheapest option for the group size: rent per day × days + fuel per km × the route's kilometres.</p>
        <div className="space-y-2">{v.vehicles.map((x, i) => (
          <div key={i} className="grid items-end gap-2 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]">
            <Input label="Vehicle" value={x.name} onChange={(e) => up((n) => { n.vehicles[i].name = e.target.value })} />
            <Input label="Seats" type="number" min="1" value={x.seats} onChange={(e) => up((n) => { n.vehicles[i].seats = num(e.target.value) })} />
            <Input label="Per day (PKR)" type="number" min="0" value={x.perDay} onChange={(e) => up((n) => { n.vehicles[i].perDay = num(e.target.value) })} />
            <Input label="Per km (PKR)" type="number" min="0" value={x.perKm} onChange={(e) => up((n) => { n.vehicles[i].perKm = num(e.target.value) })} />
            <button type="button" className="pb-2 text-sm text-red-700" onClick={() => up((n) => { n.vehicles.splice(i, 1) })} disabled={v.vehicles.length < 2}>Remove</button>
          </div>))}</div>
        <button type="button" className="mt-2 text-sm text-secondary underline" onClick={() => up((n) => { n.vehicles.push({ name: '', seats: 4, perDay: 0, perKm: 0 }) })}>+ Add vehicle</button>
      </section>

      <section className="card p-5">
        <h2 className="text-xl">Getting to Gilgit-Baltistan</h2>
        <p className="mb-3 text-sm text-ink/60">Optional for travellers: return travel per person from Islamabad.</p>
        <div className="space-y-2">{v.arrival.map((x, i) => (
          <div key={i} className="grid items-end gap-2 sm:grid-cols-[3fr_1fr_auto]">
            <Input label="Option" value={x.label} onChange={(e) => up((n) => { n.arrival[i].label = e.target.value })} />
            <Input label="Per person (PKR)" type="number" min="0" value={x.perPerson} onChange={(e) => up((n) => { n.arrival[i].perPerson = num(e.target.value) })} />
            <button type="button" className="pb-2 text-sm text-red-700" onClick={() => up((n) => { n.arrival.splice(i, 1) })}>Remove</button>
          </div>))}</div>
        <button type="button" className="mt-2 text-sm text-secondary underline" onClick={() => up((n) => { n.arrival.push({ key: `opt${Date.now() % 100000}`, label: '', perPerson: 0 }) })}>+ Add option</button>
      </section>

      <section className="card grid gap-3 p-5 sm:grid-cols-3">
        <Input label="People per hotel room" type="number" min="1" max="6" value={v.peoplePerRoom} onChange={(e) => up((n) => { n.peoplePerRoom = e.target.value })} />
        <Input label="Safety buffer (%)" type="number" min="0" max="100" value={v.bufferPercent} onChange={(e) => up((n) => { n.bufferPercent = e.target.value })} />
        <Input label="Look for hotels within (km of each stop)" type="number" min="1" value={v.stayRadiusKm} onChange={(e) => up((n) => { n.stayRadiusKm = e.target.value })} />
        <Input className="sm:col-span-3" label="Note shown to travellers" value={v.note} onChange={(e) => up((n) => { n.note = e.target.value })} />
      </section>
      <div className="sticky bottom-0 bg-mist/90 py-3"><Button onClick={save} loading={busy}>Save rates</Button></div>
    </div>
  )
}

function StayPrices() {
  const toast = useToast()
  const { data, loading, reload } = useFetch('/planner/stay-prices')
  const [edit, setEdit] = useState({})
  const [q, setQ] = useState('')
  if (loading) return <p>Loading…</p>
  const save = async (room) => {
    try {
      const r = await client.patch(`/planner/rooms/${room._id}`, { pricePerNight: Number(edit[room._id]) })
      toast(`Price updated. The hotel now starts from ${money(r.data.priceFrom)}`); setEdit((e) => { const n = { ...e }; delete n[room._id]; return n }); reload()
    } catch (e) { toast(e.message, 'error') }
  }
  const toggle = async (room) => { try { await client.patch(`/planner/rooms/${room._id}`, { active: !room.active }); reload() } catch (e) { toast(e.message, 'error') } }
  const list = (data || []).filter((p) => !q || `${p.name} ${p.region?.name}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm text-ink/70">Room prices per night for every approved hotel. These are the same prices travellers see and book, and the planner uses the cheapest active room of each hotel.
        Hotel owners can also change their own prices.</p>
      <Input label="Search hotels" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-sm" />
      <div className="grid gap-4 lg:grid-cols-2">{list.map((p) => (
        <section key={p._id} className="card p-4">
          <div className="flex items-baseline justify-between gap-2"><Link to={`/stay/${p.slug}`} target="_blank" className="font-semibold text-primary">{p.name}</Link>
            <span className="text-xs text-ink/60">{niceLabel(p.type)} · {p.region?.name} · from <strong>{p.priceFrom ? money(p.priceFrom) : '—'}</strong></span></div>
          <table className="mt-2 w-full text-sm"><tbody>{p.rooms.map((r) => (
            <tr key={r._id} className={`border-t border-sand ${r.active ? '' : 'opacity-50'}`}>
              <td className="py-1.5">{r.name}<span className="block text-xs text-ink/50">{niceLabel(r.type)} · {r.capacity} guests · {r.totalUnits} rooms</span></td>
              <td className="w-36 py-1.5"><label className="sr-only" htmlFor={`price-${r._id}`}>Price per night for {r.name}</label>
                <input id={`price-${r._id}`} type="number" min="0" value={edit[r._id] ?? r.pricePerNight} onChange={(e) => setEdit({ ...edit, [r._id]: e.target.value })}
                  className="w-full rounded-lg border border-sand px-2 py-1 text-right" /></td>
              <td className="w-32 py-1.5 pl-2 text-right">
                {edit[r._id] !== undefined && Number(edit[r._id]) !== r.pricePerNight
                  ? <button type="button" onClick={() => save(r)} className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-white">Save</button>
                  : <button type="button" onClick={() => toggle(r)} className="text-xs text-secondary underline">{r.active ? 'Turn off' : 'Turn on'}</button>}</td>
            </tr>))}</tbody></table>
        </section>))}</div>
      {!list.length && <p className="card p-6 text-ink/60">No approved hotels yet.</p>}
    </div>
  )
}
