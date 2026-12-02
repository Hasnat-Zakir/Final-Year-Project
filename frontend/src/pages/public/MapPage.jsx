import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CircleMarker, GeoJSON, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Button from '../../components/ui/Button'
import { useToast } from '../../components/ui/Toast'
import '../../components/map/MiniMap' // registers Leaflet default marker icons

const GB_CENTER = [35.9, 74.8]
const GB = { latMin: 34.3, latMax: 37.2, lngMin: 72.3, lngMax: 77.9 }
const inGB = (p) => p.lat >= GB.latMin && p.lat <= GB.latMax && p.lng >= GB.lngMin && p.lng <= GB.lngMax
const COLORS = { destination: '#0f766e', property: '#b45309' }
const dot = (type) => L.divIcon({ className: '', html: `<span style="display:block;width:14px;height:14px;border-radius:50%;background:${COLORS[type]};border:2px solid #fff;box-shadow:0 0 3px rgba(0,0,0,.5)"></span>`, iconSize: [14, 14], iconAnchor: [7, 7] })
const ICONS = { destination: dot('destination'), property: dot('property') }
const num = (n) => L.divIcon({ className: '', html: `<span style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:#1d4ed8;color:#fff;font-size:12px;font-weight:700;border:2px solid #fff">${n}</span>`, iconSize: [24, 24], iconAnchor: [12, 12] })

function FitRoute({ geometry, focus }) {
  const map = useMap()
  useEffect(() => { if (geometry) map.fitBounds(L.geoJSON(geometry).getBounds(), { padding: [30, 30] }) }, [geometry, map])
  useEffect(() => { if (focus) map.setView([focus.lat, focus.lng], 11) }, [focus, map])
  return null
}

export default function MapPage() {
  const toast = useToast()
  const [sp] = useSearchParams()
  const [show, setShow] = useState({ destination: true, property: true })
  const [route, setRoute] = useState([])
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [me, setMe] = useState(null)
  const [nearby, setNearby] = useState(null)
  const { data: points, loading } = useFetch('/map/points')

  // /map?to=lat,lng,Name preloads a destination (used by "Plan a route" links).
  const preset = useMemo(() => {
    const [lat, lng, ...name] = (sp.get('to') || '').split(',')
    const p = { lat: Number(lat), lng: Number(lng), name: name.join(',') || 'Destination' }
    return Number.isFinite(p.lat) && Number.isFinite(p.lng) && inGB(p) ? p : null
  }, [sp])
  useEffect(() => { if (preset) setRoute([{ key: 'preset', ...preset }]) }, [preset])

  const visible = useMemo(() => (points || []).filter((p) => show[p.type]), [points, show])
  const add = (p) => { setResult(null); setRoute((r) => (r.length >= 10 ? (toast('A route can have at most 10 stops', 'error'), r) : r.some((x) => x.key === p.key) ? r : [...r, p])) }
  const move = (i, d) => { setResult(null); setRoute((r) => { const n = [...r]; const j = i + d; if (j < 0 || j >= n.length) return r;[n[i], n[j]] = [n[j], n[i]]; return n }) }

  const locate = () => {
    if (!navigator.geolocation) return toast('Location is not supported by this browser', 'error')
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const p = { lat: pos.coords.latitude, lng: pos.coords.longitude }
      setMe(p)
      if (!inGB(p)) return toast('You appear to be outside Gilgit-Baltistan, so nearby places are not shown.', 'error')
      try { setNearby((await client.get('/map/nearby', { params: { ...p, radiusKm: 50, limit: 8 } })).data) } catch (e) { toast(e.message, 'error') }
    }, () => toast('Location permission denied. You can still pick places on the map.', 'error'), { timeout: 10000 })
  }

  const plan = async () => {
    setBusy(true)
    try { setResult((await client.post('/map/route', { waypoints: route.map(({ lat, lng }) => ({ lat, lng })) })).data) } catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }
  const useMyLocation = () => {
    if (!me || !inGB(me)) return toast('Press "Find places near me" first (location must be inside Gilgit-Baltistan)', 'error')
    setResult(null); setRoute((r) => [{ key: 'me', ...me, name: 'My location' }, ...r.filter((x) => x.key !== 'me')])
  }

  return (
    <div className="container-page py-8">
      <h1 className="text-3xl text-primary">Map &amp; route planner</h1>
      <p className="mb-4 text-sm text-ink/70">Explore destinations and stays, then add stops to plan a driving route. Routing is estimated by OSRM on OpenStreetMap data; mountain roads can be closed by weather, so confirm locally.</p>
      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <MapContainer center={GB_CENTER} zoom={7} style={{ height: '70vh' }} className="z-0 rounded-xl border border-sand" scrollWheelZoom>
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {visible.map((p) => (
            <Marker key={p.type + p.id} position={[p.lat, p.lng]} icon={ICONS[p.type]}>
              <Popup>
                <p className="font-medium">{p.name}</p>
                <p className="text-xs capitalize">{p.type} · {String(p.subtitle || '').replace(/_/g, ' ')}</p>
                <div className="mt-1 flex gap-3 text-xs"><Link to={p.url} className="text-secondary underline">Details</Link>
                  <button className="text-secondary underline" onClick={() => add({ key: p.type + p.id, lat: p.lat, lng: p.lng, name: p.name })}>Add to route</button></div>
              </Popup>
            </Marker>
          ))}
          {route.map((w, i) => <Marker key={`w${w.key}`} position={[w.lat, w.lng]} icon={num(i + 1)} zIndexOffset={1000} />)}
          {me && <CircleMarker center={[me.lat, me.lng]} radius={8} pathOptions={{ color: '#2563eb' }}><Popup>You are here</Popup></CircleMarker>}
          {result && <GeoJSON key={JSON.stringify(result.geometry.coordinates[0]) + result.distanceKm} data={result.geometry} style={{ color: '#1d4ed8', weight: 5 }} />}
          <FitRoute geometry={result?.geometry} focus={preset} />
        </MapContainer>

        <aside className="space-y-4">
          <section className="card p-4">
            <h2 className="mb-2 text-lg">Show on map</h2>
            {[['destination', 'Destinations'], ['property', 'Hotels & stays']].map(([k, l]) => (
              <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={show[k]} onChange={(e) => setShow({ ...show, [k]: e.target.checked })} />
                <span className="inline-block h-3 w-3 rounded-full" style={{ background: COLORS[k] }} />{l}</label>))}
            {loading && <p className="mt-2 text-xs">Loading places…</p>}
            <p className="mt-2 text-xs text-ink/60">{visible.length} place(s) shown</p>
          </section>

          <section className="card p-4">
            <h2 className="mb-2 text-lg">Route ({route.length}/10 stops)</h2>
            {!route.length ? <p className="text-sm text-ink/60">Click a marker and choose “Add to route”.</p> : (
              <ol className="space-y-1 text-sm">{route.map((w, i) => (
                <li key={w.key} className="flex items-center gap-1"><span className="w-5 font-bold text-blue-700">{i + 1}</span><span className="flex-1 truncate">{w.name}</span>
                  <button aria-label="Move up" onClick={() => move(i, -1)} disabled={!i}>↑</button>
                  <button aria-label="Move down" onClick={() => move(i, 1)} disabled={i === route.length - 1}>↓</button>
                  <button aria-label={`Remove ${w.name}`} className="text-red-700" onClick={() => { setResult(null); setRoute(route.filter((x) => x !== w)) }}>✕</button></li>))}</ol>)}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={plan} loading={busy} disabled={route.length < 2}>Plan route</Button>
              <button className="text-sm text-secondary" onClick={useMyLocation}>Start from my location</button>
              {!!route.length && <button className="text-sm text-red-700" onClick={() => { setRoute([]); setResult(null) }}>Clear</button>}
            </div>
            {result && (
              <div className="mt-3 rounded-lg bg-sand/40 p-3 text-sm">
                <p><strong>{result.distanceKm} km</strong> · about <strong>{Math.floor(result.durationMin / 60)} h {result.durationMin % 60} min</strong> driving</p>
                {result.legs.length > 1 && <ul className="mt-1 text-xs text-ink/70">{result.legs.map((l, i) => <li key={i}>{route[i].name} → {route[i + 1].name}: {l.distanceKm} km, {l.durationMin} min</li>)}</ul>}
              </div>)}
          </section>

          <section className="card p-4">
            <h2 className="mb-1 text-lg">Near me</h2>
            <p className="mb-2 text-xs text-ink/60">Your location is used only in your browser and for this search. It is never stored.</p>
            <Button onClick={locate}>Find places near me</Button>
            {nearby && (nearby.length ? <ul className="mt-2 space-y-1 text-sm">{nearby.map((p) => <li key={p.type + p.id}><Link to={p.url} className="text-secondary underline">{p.name}</Link> <span className="text-xs text-ink/60">{p.distanceKm} km</span></li>)}</ul> : <p className="mt-2 text-sm">Nothing found within 50 km.</p>)}
          </section>
        </aside>
      </div>
    </div>
  )
}
