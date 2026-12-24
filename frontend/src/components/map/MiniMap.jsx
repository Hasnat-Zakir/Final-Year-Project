import { MapContainer, Marker, Popup } from 'react-leaflet'
import BaseTiles from './BaseTiles'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import icon from 'leaflet/dist/images/marker-icon.png'
import icon2x from 'leaflet/dist/images/marker-icon-2x.png'
import shadow from 'leaflet/dist/images/marker-shadow.png'

// Leaflet's default icon prepends its own image folder to these URLs (giving a broken image under Vite),
// so the marker uses an explicit icon instead.
const pin = L.icon({ iconUrl: icon, iconRetinaUrl: icon2x, shadowUrl: shadow, iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41] })

// Single-location map (English-label tiles from BaseTiles).
export default function MiniMap({ lat, lng, label, zoom = 10, height = 320 }) {
  return (
    <MapContainer center={[lat, lng]} zoom={zoom} scrollWheelZoom={false} style={{ height }} className="z-0 rounded-xl border border-sand">
      <BaseTiles />
      <Marker position={[lat, lng]} icon={pin}>{label && <Popup>{label}</Popup>}</Marker>
    </MapContainer>
  )
}
