import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CircleMarker, GeoJSON, MapContainer, Marker, Popup, Tooltip, useMap, useMapEvents } from 'react-leaflet'
import RegionsLayer, { FlyToRegion, colorOf, placeIcon } from '../../components/map/RegionsLayer'
import { PLACE_KIND_META, kindOf, DEST_TYPE_META, destTypeOf, STAY_ICON_COMPONENT as GiCampingTent } from '../../components/map/placeKinds'
import BaseTiles from '../../components/map/BaseTiles'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Button from '../../components/ui/Button'
import { useToast } from '../../components/ui/Toast'
import '../../components/map/MiniMap' // registers Leaflet default marker icons

const GB_BOUNDS = [[34.55, 72.5], [37.05, 77.85]] // extent of the Gilgit-Baltistan outline
const GB = { latMin: 34.3, latMax: 37.2, lngMin: 72.3, lngMax: 77.9 }
const inGB = (p) => p.lat >= GB.latMin && p.lat <= GB.latMax && p.lng >= GB.lngMin && p.lng <= GB.lngMax
const COLORS = { destination: '#14243A', property: '#E39B17', place: '#265E86' } // website navy, gold and mountain blue
const dot = (type) => L.divIcon({ className: '', html: `<span style="display:block;width:16px;height:16px;border-radius:50%;background:${COLORS[type]};border:3px solid ${type === 'destination' ? '#F2B33D' : '#fff'};box-shadow:0 1px 4px rgba(0,0,0,.45)"></span>`, iconSize: [16, 16], iconAnchor: [8, 8] })
const ICONS = { destination: dot('destination'), property: dot('property') }

// Destination types and the icon each one gets on the map.
const TYPES = DEST_TYPE_META
const typeOf = (p) => destTypeOf(p.subtitle)
const TYPE_ICONS = Object.fromEntries(Object.entries(TYPES).map(([k, [, Icon]]) => [k, placeIcon(Icon)]))
const STAY_ICON = placeIcon(GiCampingTent, { bg: '#E39B17', ring: '#ffffff', fg: '#ffffff', size: 26 })
// Admin-added map places (hotels, hiking areas, natural areas...) are blue with a white icon.
const KIND_ICONS = Object.fromEntries(Object.entries(PLACE_KIND_META).map(([k, [, Icon]]) => [k, placeIcon(Icon, { bg: '#265E86', ring: '#ffffff', fg: '#ffffff', size: 28 })]))
const iconFor = (p) => (p.type === 'destination' ? TYPE_ICONS[typeOf(p)] : p.type === 'place' ? KIND_ICONS[kindOf(p.subtitle)] : STAY_ICON)

// Names show next to every place once the visitor zooms in.
function ZoomWatch({ onZoom }) {
  const map = useMapEvents({ zoomend: () => onZoom(map.getZoom()) })
  useEffect(() => { onZoom(map.getZoom()) }, [map, onZoom])
  return null
}
const num = (n) => L.divIcon({ className: '', html: `<span style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:#F2B33D;color:#14243A;font-size:12px;font-weight:700;border:2px solid #fff">${n}</span>`, iconSize: [24, 24], iconAnchor: [12, 12] })

function FitRoute({ geometry, focus }) {
  const map = useMap()
  useEffect(() => { if (geometry) map.fitBounds(L.geoJSON(geometry).getBounds(), { padding: [30, 30] }) }, [geometry, map])
  useEffect(() => { if (focus) map.setView([focus.lat, focus.lng], 11) }, [focus, map])
  return null
}

export default function MapPage() {
  const toast = useToast()
  const [sp] = useSearchParams()
  const [show, setShow] = useState({ destination: true, property: true, place: true, regions: true })
  const [hiddenKinds, setHiddenKinds] = useState([])
  const [hiddenTypes, setHiddenTypes] = useState([])
  const [fly, setFly] = useState(null)
  const [zoom, setZoom] = useState(7)
  const { data: regions } = useFetch('/regions', { limit: 50 })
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

  const visible = useMemo(() => (points || []).filter((p) => show[p.type] && !(p.type === 'destination' && hiddenTypes.includes(typeOf(p))) && !(p.type === 'place' && hiddenKinds.includes(kindOf(p.subtitle)))), [points, show, hiddenTypes, hiddenKinds])
  // Places per region (by the region each record belongs to) and which destination types exist.
  const counts = useMemo(() => {
    const nameById = Object.fromEntries((regions || []).map((r) => [r._id, r.name]))
    const c = {}; for (const p of points || []) { const n = nameById[p.region]; if (n) c[n] = (c[n] || 0) + 1 }
    return c
  }, [points, regions])
  const typesPresent = useMemo(() => Object.keys(TYPES).filter((k) => (points || []).some((p) => p.type === 'destination' && typeOf(p) === k)), [points])
  const kindsPresent = useMemo(() => Object.keys(PLACE_KIND_META).filter((k) => (points || []).some((p) => p.type === 'place' && kindOf(p.subtitle) === k)), [points])
  const toggleKind = (k) => setHiddenKinds((h) => (h.includes(k) ? h.filter((x) => x !== k) : [...h, k]))
  const toggleType = (k) => setHiddenTypes((h) => (h.includes(k) ? h.filter((x) => x !== k) : [...h, k]))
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
        <MapContainer bounds={GB_BOUNDS} boundsOptions={{ padding: [12, 12] }} zoomSnap={0.25} style={{ height: '70vh' }} className="z-0 rounded-xl border border-sand" scrollWheelZoom>
          <BaseTiles />
          <ZoomWatch onZoom={setZoom} />
          <FlyToRegion name={fly} onDone={() => setFly(null)} />
          {show.regions && <RegionsLayer regions={regions || []} counts={counts} />}
          {visible.map((p) => (
            <Marker key={p.type + p.id} position={[p.lat, p.lng]} icon={iconFor(p)}>
              <Tooltip key={zoom >= 9 ? 'on' : 'off'} permanent={zoom >= 9} direction="right" offset={[4, 0]} className="place-label">{p.name}</Tooltip>
              <Popup>
                {p.image && <img src={p.image} alt="" className="-mx-1 mb-2 h-24 w-[220px] max-w-none rounded-lg object-cover" />}
                <p className="font-medium">{p.name}</p>
                <p className="text-xs capitalize">{p.type === 'place' ? PLACE_KIND_META[kindOf(p.subtitle)][0] : `${p.type} · ${String(p.subtitle || '').replace(/_/g, ' ')}`}</p>
                {p.summary && <p className="mt-1 max-w-[220px] text-xs text-ink/70">{p.summary}</p>}
                <div className="mt-1 flex gap-3 text-xs"><Link to={p.url} className="font-semibold text-secondary underline">Read the full article →</Link>
                  <button className="text-secondary underline" onClick={() => add({ key: p.type + p.id, lat: p.lat, lng: p.lng, name: p.name })}>Add to route</button></div>
              </Popup>
            </Marker>
          ))}
          {route.map((w, i) => <Marker key={`w${w.key}`} position={[w.lat, w.lng]} icon={num(i + 1)} zIndexOffset={1000} />)}
          {me && <CircleMarker center={[me.lat, me.lng]} radius={8} pathOptions={{ color: '#2563eb' }}><Popup>You are here</Popup></CircleMarker>}
          {result && <GeoJSON key={JSON.stringify(result.geometry.coordinates[0]) + result.distanceKm} data={result.geometry} style={{ color: '#265E86', weight: 5 }} />}
          <FitRoute geometry={result?.geometry} focus={preset} />
        </MapContainer>

        <aside className="space-y-4">
          <section className="card p-4">
            <h2 className="mb-2 text-lg">Show on map</h2>
            {[['regions', 'Regions (coloured areas)', 'linear-gradient(135deg,#3B82C4,#E0A21B,#2F8F7A)'], ['destination', 'Places to visit', COLORS.destination], ['property', 'Hotels & stays (listed)', COLORS.property], ['place', 'More places (hotels, hiking, nature...)', COLORS.place]].map(([k, l, c]) => (
              <label key={k} className="flex items-center gap-2 py-0.5 text-sm"><input type="checkbox" checked={show[k]} onChange={(e) => setShow({ ...show, [k]: e.target.checked })} />
                <span className="inline-block h-3 w-3 rounded-full" style={{ background: c }} />{l}</label>))}
            {show.destination && typesPresent.length > 0 && <>
              <p className="mb-1.5 mt-3 text-xs font-semibold uppercase tracking-wide text-ink/50">Types of places (click to hide/show)</p>
              <div className="flex flex-wrap gap-1.5">{typesPresent.map((k) => {
                const [label, Icon] = TYPES[k]; const off = hiddenTypes.includes(k)
                return <button key={k} type="button" onClick={() => toggleType(k)} aria-pressed={!off}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition ${off ? 'border-sand bg-white text-ink/40 line-through' : 'border-primary/20 bg-primary text-white'}`}><Icon className={off ? '' : 'text-accent'} />{label}</button>
              })}</div>
            </>}
            {show.place && kindsPresent.length > 0 && <>
              <p className="mb-1.5 mt-3 text-xs font-semibold uppercase tracking-wide text-ink/50">More places</p>
              <div className="flex flex-wrap gap-1.5">{kindsPresent.map((k) => {
                const [label, Icon] = PLACE_KIND_META[k]; const off = hiddenKinds.includes(k)
                return <button key={k} type="button" onClick={() => toggleKind(k)} aria-pressed={!off}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition ${off ? 'border-sand bg-white text-ink/40 line-through' : 'border-secondary/20 bg-secondary text-white'}`}><Icon />{label}</button>
              })}</div>
            </>}
            {loading && <p className="mt-2 text-xs">Loading places…</p>}
            <p className="mt-2 text-xs text-ink/60">{visible.length} place(s) shown</p>
          </section>

          {show.regions && regions?.length > 0 && (
            <section className="card p-4">
              <h2 className="mb-2 text-lg">Regions</h2>
              <p className="mb-2 text-xs text-ink/60">Click a region to zoom to it.</p>
              <ul className="grid grid-cols-2 gap-1">{[...regions].sort((a, b) => a.name.localeCompare(b.name)).map((r) => (
                <li key={r._id}><button type="button" onClick={() => setFly(r.name)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-sm hover:bg-mist">
                  <span className="inline-block h-3 w-3 shrink-0 rounded-sm" style={{ background: colorOf(r.name) }} /><span className="flex-1 truncate">{r.name}</span><span className="text-xs text-ink/50">{counts[r.name] || 0}</span></button></li>))}</ul>
            </section>
          )}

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
