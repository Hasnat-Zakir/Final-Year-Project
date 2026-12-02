import { useState } from 'react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import { useToast } from '../../components/ui/Toast'
import { fmtDate } from '../../constants/accommodation'

const STATUS = { scheduled: 'bg-amber-100 text-amber-800', active: 'bg-green-100 text-green-800', completed: 'bg-gray-200 text-gray-700', cancelled: 'bg-red-100 text-red-800' }

function Assign({ trip, onClose, onSaved }) {
  const toast = useToast()
  const { data: guides } = useFetch('/agency/me/guides', { limit: 100 })
  const { data: vehicles } = useFetch('/agency/me/vehicles', { limit: 100 })
  const [g, setG] = useState(trip.guides.map((x) => x._id))
  const [v, setV] = useState(trip.vehicles.map((x) => x._id))
  const tog = (arr, set, id) => set(arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id])
  const save = async () => { try { await client.patch(`/agency/me/trips/${trip.tripId}/assignments`, { guides: g, vehicles: v }); toast('Assignments saved'); onSaved() } catch (e) { toast(e.message, 'error') } }
  return (
    <Modal open onClose={onClose} title={`Assign guides & vehicles · ${trip.tripId}`}>
      <h3 className="mb-1 font-medium">Guides</h3>
      {!guides?.length && <p className="text-sm text-ink/60">Add guides under Guides first.</p>}
      {guides?.filter((x) => x.active).map((x) => <label key={x._id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={g.includes(x._id)} onChange={() => tog(g, setG, x._id)} />{x.name}</label>)}
      <h3 className="mb-1 mt-4 font-medium">Vehicles</h3>
      {!vehicles?.length && <p className="text-sm text-ink/60">Add vehicles under Vehicles first.</p>}
      {vehicles?.filter((x) => x.active).map((x) => <label key={x._id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.includes(x._id)} onChange={() => tog(v, setV, x._id)} />{x.plate} · {x.type} · seats {x.capacity}</label>)}
      <Button className="mt-4" onClick={save}>Save</Button>
    </Modal>
  )
}

// Agency view: every trip created from confirmed bookings; assign guides/vehicles, start/end live tracking.
export default function TourTrips() {
  const toast = useToast()
  const { data, loading, reload } = useFetch('/agency/me/trips')
  const [assign, setAssign] = useState(null)
  const run = async (fn, msg) => { try { await fn(); toast(msg); reload() } catch (e) { toast(e.message, 'error') } }
  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-2xl">Trips &amp; live tracking</h1>
      <p className="text-sm text-ink/70">A trip appears once the first booking on a package is confirmed. Assign at least one guide, then start tracking from one day before departure.</p>
      {loading ? <p>Loading…</p> : !data?.length ? <p className="card p-6 text-ink/70">No trips yet.</p> : data.map((t) => (
        <div key={t.tripId} className="card p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{t.package?.title} <span className="font-mono text-sm">{t.tripId}</span></p>
              <p className="text-sm text-ink/70">{t.package?.departureDate && fmtDate(t.package.departureDate)} · {t.travellers} traveller(s) · Guides: {t.guides.map((g) => g.name).join(', ') || 'none'} · Vehicles: {t.vehicles.map((v) => v.plate).join(', ') || 'none'}</p>
            </div>
            <span className={`rounded px-2 py-0.5 text-xs ${STATUS[t.status]}`}>{t.status}</span>
          </div>
          <div className="mt-3 flex gap-4 text-sm">
            {['scheduled', 'active'].includes(t.status) && <button className="text-secondary" onClick={() => setAssign(t)}>Assign guides &amp; vehicles</button>}
            {t.status === 'scheduled' && <button className="text-primary" onClick={() => run(() => client.post(`/agency/me/trips/${t.tripId}/start`), 'Trip started')}>Start trip</button>}
            {t.status === 'active' && <>
              <Link className="text-primary" to={`/agency/trips/${t.tripId}`}>Live map</Link>
              <button className="text-red-700" onClick={() => window.confirm('End the trip? All live positions will be erased.') && run(() => client.post(`/agency/me/trips/${t.tripId}/end`), 'Trip ended')}>End trip</button></>}
          </div>
        </div>
      ))}
      {assign && <Assign trip={assign} onClose={() => setAssign(null)} onSaved={() => { setAssign(null); reload() }} />}
    </div>
  )
}
