import { useEffect, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { GeoJSON, useMap } from 'react-leaflet'
import L from 'leaflet'

// District outlines of the 11 regions (geoBoundaries, CC BY 4.0), stored in public/data.
let cache = null
export function useRegionShapes() {
  const [geo, setGeo] = useState(cache)
  useEffect(() => {
    if (cache) return
    fetch('/data/gb-regions.geojson').then((r) => r.json()).then((g) => { cache = g; setGeo(g) }).catch(() => {})
  }, [])
  return geo
}

// One soft colour per region, chosen to sit well with the site's navy/gold palette.
export const REGION_COLORS = {
  Gilgit: '#3B82C4', Hunza: '#E0A21B', Nagar: '#C2603A', Skardu: '#2F8F7A', Shigar: '#7A5FB8', Ghanche: '#C2457A',
  Kharmang: '#5B8C2A', Astore: '#2B9BB3', Diamer: '#A0522D', Ghizer: '#4F6BD8', 'Gupis-Yasin': '#8A9A1F',
}
export const colorOf = (name) => REGION_COLORS[name] || '#64748B'

const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

// Coloured, labelled region areas. Hover highlights; click shows a summary with a link to the region page.
// passive: colour + labels only (no hover/popup), so clicks go straight to the map (used by the admin map).
export default function RegionsLayer({ regions = [], counts = {}, onOpen, passive = false }) {
  const geo = useRegionShapes()
  if (!geo) return null
  const bySlugName = Object.fromEntries(regions.map((r) => [r.name, r]))
  const base = (name) => ({ color: '#ffffff', weight: 1.5, opacity: 0.9, fillColor: colorOf(name), fillOpacity: 0.22 })
  return (
    <GeoJSON
      key={regions.length + JSON.stringify(counts) + passive}
      interactive={!passive}
      data={geo}
      style={(f) => base(f.properties.name)}
      onEachFeature={(f, layer) => {
        const name = f.properties.name
        const r = bySlugName[name]
        const n = counts[name] || 0
        layer.bindTooltip(esc(name), { permanent: true, direction: 'center', className: 'region-label', interactive: false })
        if (passive) return
        layer.bindPopup(
          `<div style="min-width:200px"><p style="margin:0 0 2px;font-weight:700;color:#14243A;font-size:15px">${esc(name)}</p>`
          + (r?.summary ? `<p style="margin:0 0 6px;font-size:12px;color:#475569">${esc(r.summary)}</p>` : '')
          + `<p style="margin:0 0 6px;font-size:12px"><b>${n}</b> place${n === 1 ? '' : 's'} to visit</p>`
          + (r ? `<a href="/regions/${esc(r.slug)}" style="font-size:12px;font-weight:600;color:#265E86">Open ${esc(name)} →</a>` : '') + '</div>',
        )
        layer.on({
          mouseover: () => { layer.setStyle({ weight: 3, color: '#14243A', fillOpacity: 0.4 }); layer.bringToFront() },
          mouseout: () => layer.setStyle(base(name)),
          click: () => onOpen?.(name),
        })
      }}
    />
  )
}

// Zooms the map to a region when asked (used by the sidebar list).
export function FlyToRegion({ name, onDone }) {
  const map = useMap()
  const geo = useRegionShapes()
  useEffect(() => {
    if (!name || !geo) return
    const f = geo.features.find((x) => x.properties.name === name)
    if (f) map.flyToBounds(L.geoJSON(f).getBounds(), { padding: [30, 30], duration: 0.8 })
    onDone?.()
  }, [name, geo, map, onDone])
  return null
}

// Small round icon for a destination, showing its type.
export function placeIcon(Icon, { bg = '#14243A', ring = '#F2B33D', fg = '#F2B33D', size = 30 } = {}) {
  const svg = renderToStaticMarkup(<Icon size={Math.round(size * 0.55)} color={fg} />)
  return L.divIcon({
    className: '',
    html: `<span style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:50%;background:${bg};border:2.5px solid ${ring};box-shadow:0 2px 6px rgba(0,0,0,.4)">${svg}</span>`,
    iconSize: [size, size], iconAnchor: [size / 2, size / 2], popupAnchor: [0, -size / 2], tooltipAnchor: [size / 2, 0],
  })
}
