import { useEffect, useState } from 'react'
import { GeoJSON, TileLayer } from 'react-leaflet'

// Outline of Gilgit-Baltistan from geoBoundaries (CC BY 4.0), stored in public/data.
let boundaryCache = null
function useBoundary() {
  const [geo, setGeo] = useState(boundaryCache)
  useEffect(() => {
    if (boundaryCache) return
    fetch('/data/gilgit-baltistan.geojson').then((r) => r.json()).then((g) => { boundaryCache = g; setGeo(g) }).catch(() => {})
  }, [])
  return geo
}

// A world-sized polygon with Gilgit-Baltistan cut out, used to softly dim everything outside the region.
const WORLD = [[-180, -90], [180, -90], [180, 90], [-180, 90], [-180, -90]]
const maskOf = (g) => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [WORLD, ...(g.geometry.type === 'Polygon' ? [g.geometry.coordinates[0]] : g.geometry.coordinates.map((p) => p[0]))] } })

// Shared base map for every map on the site.
// Esri World Topographic Map: English labels plus clear roads, rivers and terrain (the standard OpenStreetMap tiles use the local
// script, so Pakistan shows Urdu). No API key needed; the attribution below is required.
export default function BaseTiles({ boundary = true }) {
  const geo = useBoundary()
  return (
    <>
      <TileLayer
        attribution='Tiles &copy; <a href="https://www.esri.com/">Esri</a> &mdash; Esri, HERE, Garmin, Intermap, USGS, NGA, &copy; OpenStreetMap contributors, and the GIS user community | Boundary: <a href="https://www.geoboundaries.org">geoBoundaries</a>'
        url={import.meta.env.VITE_TILE_URL || 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}'}
        maxZoom={19}
      />
      {boundary && geo && <>
        {/* Light navy veil outside GB; inside stays untouched so the map detail is fully clear. */}
        <GeoJSON data={maskOf(geo)} interactive={false} style={{ stroke: false, fillColor: '#14243A', fillOpacity: 0.18 }} />
        {/* Website colours: a soft gold glow with a crisp navy line on top. */}
        <GeoJSON data={geo} interactive={false} style={{ color: '#F2B33D', weight: 9, opacity: 0.55, fill: false, lineJoin: 'round' }} />
        <GeoJSON data={geo} interactive={false} style={{ color: '#14243A', weight: 2.5, opacity: 0.95, fill: false, lineJoin: 'round' }} />
      </>}
    </>
  )
}
