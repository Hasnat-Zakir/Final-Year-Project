import { useEffect } from 'react'
import { MapContainer, Marker, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import BaseTiles from './BaseTiles'

const GB_BOUNDS = [[34.55, 72.5], [37.05, 77.85]]
const pin = L.divIcon({
  className: '',
  html: '<span style="display:block;width:22px;height:22px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#14243A;border:3px solid #F2B33D;box-shadow:0 2px 6px rgba(0,0,0,.45)"></span>',
  iconSize: [22, 22], iconAnchor: [11, 22],
})

function ClickToSet({ onPick }) {
  useMapEvents({ click: (e) => onPick(e.latlng) })
  return null
}
// Inside a dialog the map is measured before the dialog has its final size, which leaves grey tiles:
// re-measure whenever the container changes size.
function FitContainer() {
  const map = useMap()
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize())
    ro.observe(map.getContainer())
    const t = setTimeout(() => map.invalidateSize(), 300)
    return () => { ro.disconnect(); clearTimeout(t) }
  }, [map])
  return null
}
function Follow({ pos }) {
  const map = useMap()
  useEffect(() => { if (pos) map.setView(pos, Math.max(map.getZoom(), 10)) }, [pos?.[0], pos?.[1]]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

// Admin helper: click the map (or drag the pin) to set a place's latitude/longitude.
export default function CoordsPicker({ lat, lng, onChange }) {
  const has = lat !== '' && lng !== '' && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))
  const pos = has ? [Number(lat), Number(lng)] : null
  const set = ({ lat: a, lng: b }) => onChange({ lat: Number(a.toFixed(5)), lng: Number(b.toFixed(5)) })
  return (
    <div>
      <MapContainer bounds={GB_BOUNDS} zoomSnap={0.25} scrollWheelZoom style={{ height: 300 }} className="z-0 rounded-xl border border-sand">
        <BaseTiles />
        <FitContainer />
        <ClickToSet onPick={set} />
        <Follow pos={pos} />
        {pos && <Marker position={pos} icon={pin} draggable eventHandlers={{ dragend: (e) => set(e.target.getLatLng()) }} />}
      </MapContainer>
      <p className="mt-1 text-xs text-ink/60">Click on the map to place the pin, or drag it. The numbers below fill in automatically.</p>
    </div>
  )
}
