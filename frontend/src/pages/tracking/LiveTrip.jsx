import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'
import client from '../../api/client'
import Button from '../../components/ui/Button'
import { useToast } from '../../components/ui/Toast'
import '../../components/map/MiniMap'
import useTripSocket from './useTripSocket'
import { SosPanel } from '../engage/EmergencyPage'

const COLOR = { leader: '#1d4ed8', tourist: '#15803d' }

function Fit({ points }) {
  const map = useMap()
  const done = useRef(false)
  useEffect(() => {
    if (done.current || !points.length) return
    done.current = true
    map.fitBounds(points.map((p) => [p.lat, p.lng]), { padding: [40, 40], maxZoom: 13 })
  }, [points, map])
  return null
}

const ago = (t) => { const s = Math.max(0, Math.round((Date.now() - new Date(t)) / 1000)); return s < 60 ? `${s}s ago` : `${Math.round(s / 60)} min ago` }

// mode "tourist": see the guide/leader; optionally share your own position (with consent).
// mode "staff": agency owner or admin; see everyone who is sharing; agency owner can also share the leader position.
export default function LiveTrip({ mode }) {
  const { tripId } = useParams()
  const toast = useToast()
  const { status, error, trip, role, locations, send, stop } = useTripSocket(tripId)
  const [consent, setConsent] = useState(false)
  const [sharing, setSharing] = useState(false)
  const watch = useRef(null)
  const lastSent = useRef(0)
  const active = trip?.status === 'active'
  const canShare = (role === 'tourist' && consent) || role === 'agency'

  useEffect(() => { if (mode === 'tourist') client.get(`/trips/${tripId}/consent`).then((r) => setConsent(r.data.granted)).catch(() => {}) }, [mode, tripId])

  const endShare = () => { if (watch.current != null) navigator.geolocation.clearWatch(watch.current); watch.current = null; setSharing(false) }
  useEffect(() => endShare, []) // stop sharing when leaving the page
  useEffect(() => { if (sharing && (!active || !canShare)) { endShare(); stop() } }, [sharing, active, canShare, stop])

  const startShare = () => {
    if (!navigator.geolocation) return toast('Location is not supported by this browser', 'error')
    watch.current = navigator.geolocation.watchPosition(async (p) => {
      if (Date.now() - lastSent.current < 3000) return
      lastSent.current = Date.now()
      const r = await send({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) })
      if (!r.ok) toast(r.error, 'error')
    }, () => { toast('Could not read your location. Check browser permission.', 'error'); endShare() }, { enableHighAccuracy: true, maximumAge: 5000 })
    setSharing(true)
  }
  const toggleConsent = async (granted) => {
    try { await client.put(`/trips/${tripId}/consent`, { granted }); setConsent(granted); if (!granted) { endShare(); stop() } toast(granted ? 'Location sharing allowed' : 'Sharing stopped and your position erased') } catch (e) { toast(e.message, 'error') }
  }

  const pts = Object.values(locations)
  if (status === 'error') return <div className="card max-w-xl p-6"><p className="text-red-700">{error}</p><Link to={-1} className="text-secondary underline">Back</Link></div>

  return (
    <div className="max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl">Live trip <span className="font-mono text-lg">{tripId}</span></h1>
        <span className={`rounded px-2 py-0.5 text-xs ${status === 'live' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>{status === 'live' ? 'Connected' : status}</span>
      </div>
      {trip && <p className="text-sm text-ink/70">{trip.package?.title} · status: <strong>{trip.status}</strong>{!active && trip.status === 'scheduled' && ' (tracking starts when the agency starts the trip)'}
        {trip.guides?.length > 0 && <> · Guide{trip.guides.length > 1 ? 's' : ''}: {trip.guides.map((g) => `${g.name}${g.phone ? ` (${g.phone})` : ''}`).join(', ')}</>}
        {trip.vehicles?.length > 0 && <> · Vehicle: {trip.vehicles.map((v) => v.plate).join(', ')}</>}</p>}

      {mode === 'tourist' && (
        <section className="card p-4 text-sm">
          <h2 className="text-lg">Share my location</h2>
          <p className="mt-1 text-ink/70">Optional. If you allow it, your live position is visible to your agency only (not to other travellers) while the trip is active. No history is kept, and you can stop at any time, which erases your last position.</p>
          <label className="mt-2 flex items-center gap-2"><input type="checkbox" checked={consent} onChange={(e) => toggleConsent(e.target.checked)} />I agree to share my live location with my agency during this trip</label>
          {consent && active && (sharing ? <Button className="mt-2" onClick={() => { endShare(); stop() }}>Stop sharing</Button> : <Button className="mt-2" onClick={startShare}>Start sharing now</Button>)}
          {consent && !active && <p className="mt-2 text-amber-800">Sharing is available once the trip is active.</p>}
        </section>)}
      {mode === 'tourist' && trip && ['scheduled', 'active'].includes(trip.status) && <SosPanel tripId={tripId} />}
      {role === 'agency' && active && (
        <section className="card p-4 text-sm">
          <p className="mb-2 text-ink/70">Share this device&apos;s position as the trip leader so travellers can see where the group is.</p>
          {sharing ? <Button onClick={() => { endShare(); stop() }}>Stop sharing leader position</Button> : <Button onClick={startShare}>Share leader position</Button>}
        </section>)}

      <MapContainer center={[35.9, 74.8]} zoom={7} style={{ height: '55vh' }} className="z-0 rounded-xl border border-sand">
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {pts.map((p) => (
          <CircleMarker key={p.userId} center={[p.lat, p.lng]} radius={9} pathOptions={{ color: '#fff', weight: 2, fillColor: COLOR[p.kind], fillOpacity: 1 }}>
            <Popup><strong>{p.name}</strong><br />{p.kind === 'leader' ? 'Trip leader' : 'Traveller'} · {ago(p.at)}</Popup>
          </CircleMarker>))}
        <Fit points={pts} />
      </MapContainer>
      <ul className="flex flex-wrap gap-4 text-sm"><li><span className="mr-1 inline-block h-3 w-3 rounded-full" style={{ background: COLOR.leader }} />Trip leader</li>
        {mode === 'staff' && <li><span className="mr-1 inline-block h-3 w-3 rounded-full" style={{ background: COLOR.tourist }} />Travellers sharing</li>}
        <li className="text-ink/60">{pts.length ? `${pts.length} position(s) shown` : 'No positions shared yet'}</li></ul>
    </div>
  )
}
