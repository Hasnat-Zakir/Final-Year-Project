import { useMemo, useState } from 'react'
import { MapContainer, Marker, Popup, Tooltip, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import { useToast } from '../../components/ui/Toast'
import ResourceForm, { toFormValues, toPayload } from '../../components/cms/ResourceForm'
import BaseTiles from '../../components/map/BaseTiles'
import RegionsLayer, { colorOf, placeIcon, useRegionShapes } from '../../components/map/RegionsLayer'
import { PLACE_KIND_META, kindOf, DEST_TYPE_META, destTypeOf, regionAt } from '../../components/map/placeKinds'
import { CONTENT } from './contentConfigs'

const GB_BOUNDS = [[34.55, 72.5], [37.05, 77.85]]
// What can be managed here: destinations (navy icons) and admin map places (blue icons).
const KINDS = {
  destinations: { cfg: CONTENT.destinations, label: 'Destination', typeField: 'category', meta: DEST_TYPE_META, typeOf: destTypeOf, colors: { bg: '#14243A', ring: '#F2B33D', fg: '#F2B33D' }, url: (r) => `/destinations/${r.slug}` },
  places: { cfg: CONTENT.places, label: 'Map place', typeField: 'kind', meta: PLACE_KIND_META, typeOf: kindOf, colors: { bg: '#265E86', ring: '#ffffff', fg: '#ffffff' }, url: (r) => `/places/${r.slug}` },
}
const iconCache = {}
const iconFor = (kind, type, hidden) => {
  const k = `${kind}:${type}:${hidden}`
  if (!iconCache[k]) {
    const K = KINDS[kind]; const [, Icon] = K.meta[type]
    iconCache[k] = placeIcon(Icon, hidden ? { bg: '#94A3B8', ring: '#ffffff', fg: '#ffffff', size: 28 } : { ...K.colors, size: 30 })
  }
  return iconCache[k]
}

function ClickToAdd({ onPick }) {
  useMapEvents({ click: (e) => onPick({ lat: Number(e.latlng.lat.toFixed(5)), lng: Number(e.latlng.lng.toFixed(5)) }) })
  return null
}

// Admin "Map" section: the whole map in one place. Click the map to add something there; click a marker to manage it.
export default function MapManager() {
  const toast = useToast()
  const [show, setShow] = useState({ destinations: true, places: true, regions: true, hidden: true })
  const [pick, setPick] = useState(null) // { lat, lng, region } chosen by clicking the map
  const [edit, setEdit] = useState(null) // { kind, id?, values }
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const { data: regions } = useFetch('/regions/manage', { limit: 50 })
  const dest = useFetch('/destinations/manage', { limit: 50 })
  const places = useFetch('/map-places/manage', { limit: 50 })
  const shapes = useRegionShapes()

  const items = useMemo(() => [
    ...(dest.data || []).map((r) => ({ kind: 'destinations', r })),
    ...(places.data || []).map((r) => ({ kind: 'places', r })),
  ].filter(({ kind, r }) => show[kind] && (show.hidden || r.status === 'published') && Number.isFinite(r.lat)), [dest.data, places.data, show])
  const counts = useMemo(() => {
    const c = {}; for (const { r } of items) { const n = r.region?.name; if (n) c[n] = (c[n] || 0) + 1 }
    return c
  }, [items])
  const reload = () => { dest.reload(); places.reload() }

  const open = (kind, rec) => { setErrors({}); setPick(null); setEdit({ kind, id: rec?._id, values: toFormValues(KINDS[kind].cfg.fields, rec) }) }
  const addAt = (kind) => {
    const regionId = regions?.find((x) => x.name === pick.region)?._id
    open(kind, { lat: pick.lat, lng: pick.lng, ...(regionId && { region: regionId }) })
  }
  const save = async (e) => {
    e.preventDefault(); setSaving(true); setErrors({})
    const { cfg } = KINDS[edit.kind]
    try {
      const body = toPayload(cfg.fields, edit.values, !edit.id)
      if (edit.id) await client.patch(`${cfg.endpoint}/${edit.id}`, body)
      else await client.post(cfg.endpoint, { ...body, status: 'published' }) // added from the map: show it straight away
      toast(edit.id ? 'Saved' : 'Added to the map'); setEdit(null); reload()
    } catch (er) {
      toast(er.message, 'error')
      if (er.details) setErrors(Object.fromEntries(er.details.map((d) => [d.field, d.message])))
    } finally { setSaving(false) }
  }
  const toggle = async (kind, r) => {
    try {
      await client.patch(`${KINDS[kind].cfg.endpoint}/${r._id}/publish`, { published: r.status !== 'published' })
      toast(r.status === 'published' ? `"${r.name}" hidden from the website` : `"${r.name}" is visible on the website`); reload()
    } catch (er) { toast(er.message, 'error') }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl">Map</h1>
        <p className="mt-1 text-sm text-ink/70">Everything on the public map, in one place. <strong>Click anywhere on the map</strong> to add a destination or a map place (hotel, hiking area, natural area...) at that spot.
          <strong> Click an icon</strong> to edit it, hide it or open its page. Faded grey icons are hidden from visitors.</p>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_18rem]">
        <MapContainer bounds={GB_BOUNDS} zoomSnap={0.25} scrollWheelZoom style={{ height: '75vh' }} className="z-0 rounded-xl border border-sand">
          <BaseTiles />
          {show.regions && <RegionsLayer regions={regions || []} counts={counts} passive />}
          <ClickToAdd onPick={(p) => setPick({ ...p, region: regionAt(shapes, p.lat, p.lng) })} />
          {pick && (
            <Popup position={[pick.lat, pick.lng]} eventHandlers={{ remove: () => setPick(null) }}>
              <p className="font-semibold text-primary">Add something here</p>
              <p className="mb-2 text-xs text-ink/60">{pick.lat}, {pick.lng}{pick.region ? ` · ${pick.region}` : ' · outside Gilgit-Baltistan'}</p>
              {pick.region ? (
                <div className="flex flex-col gap-1.5">
                  <button type="button" onClick={() => addAt('places')} className="rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-white">+ Map place (hotel, hiking, nature...)</button>
                  <button type="button" onClick={() => addAt('destinations')} className="rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-white">+ Destination</button>
                </div>
              ) : <p className="text-xs text-red-700">Places can only be added inside Gilgit-Baltistan.</p>}
            </Popup>
          )}
          {items.map(({ kind, r }) => {
            const K = KINDS[kind]; const type = K.typeOf(r[K.typeField]); const hidden = r.status !== 'published'
            return (
              <Marker key={kind + r._id} position={[r.lat, r.lng]} icon={iconFor(kind, type, hidden)} opacity={hidden ? 0.75 : 1}>
                <Tooltip direction="right" offset={[6, 0]} className="place-label">{r.name}{hidden ? ' (hidden)' : ''}</Tooltip>
                <Popup>
                  <p className="font-semibold text-primary">{r.name}</p>
                  <p className="mb-2 text-xs text-ink/60">{K.label} · {K.meta[type][0]} · {r.region?.name || '—'} · <span className={hidden ? 'text-ink/60' : 'text-green-700'}>{hidden ? 'Hidden' : 'Visible'}</span></p>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => open(kind, r)} className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-white">Edit</button>
                    <button type="button" onClick={() => toggle(kind, r)} className="rounded-full border border-primary px-3 py-1 text-xs font-semibold text-primary">{hidden ? 'Show on website' : 'Hide'}</button>
                    {!hidden && <a href={K.url(r)} target="_blank" rel="noopener noreferrer" className="self-center text-xs text-secondary underline">View ↗</a>}
                  </div>
                </Popup>
              </Marker>
            )
          })}
        </MapContainer>

        <aside className="space-y-4">
          <section className="card p-4">
            <h2 className="mb-2 text-lg">Show</h2>
            {[['regions', 'Regions (coloured areas)'], ['destinations', `Destinations (${dest.data?.length ?? 0})`], ['places', `Map places (${places.data?.length ?? 0})`], ['hidden', 'Include hidden items']].map(([k, l]) => (
              <label key={k} className="flex items-center gap-2 py-0.5 text-sm"><input type="checkbox" checked={show[k]} onChange={(e) => setShow({ ...show, [k]: e.target.checked })} />{l}</label>
            ))}
          </section>
          <section className="card space-y-2 p-4 text-sm">
            <h2 className="text-lg">Add without clicking</h2>
            <Button className="w-full" onClick={() => open('places')}>+ New map place</Button>
            <Button className="w-full" variant="outline" onClick={() => open('destinations')}>+ New destination</Button>
            <p className="text-xs text-ink/60">The form has its own small map to place the pin.</p>
          </section>
          <section className="card p-4">
            <h2 className="mb-2 text-lg">Per region</h2>
            <ul className="space-y-1 text-sm">{[...(regions || [])].sort((a, b) => a.name.localeCompare(b.name)).map((r) => (
              <li key={r._id} className="flex items-center gap-2"><span className="inline-block h-3 w-3 rounded-sm" style={{ background: colorOf(r.name) }} /><span className="flex-1">{r.name}</span><span className="text-xs text-ink/50">{counts[r.name] || 0}</span></li>))}</ul>
          </section>
        </aside>
      </div>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit ? `${edit.id ? 'Edit' : 'New'} ${KINDS[edit.kind].label.toLowerCase()}` : ''} wide>
        {edit && <ResourceForm resource={edit.kind} fields={KINDS[edit.kind].cfg.fields} values={edit.values} errors={errors} onSubmit={save} submitting={saving}
          setValues={(fn) => setEdit((cur) => ({ ...cur, values: typeof fn === 'function' ? fn(cur.values) : fn }))} />}
      </Modal>
    </div>
  )
}
