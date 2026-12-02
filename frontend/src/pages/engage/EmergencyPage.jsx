import { useState } from 'react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import { useAuth } from '../../context/AuthContext'
import Button from '../../components/ui/Button'
import { useToast } from '../../components/ui/Toast'

// Admin-maintained emergency numbers + (for travellers on a trip) a deliberate SOS alert to the agency.
export function SosPanel({ tripId }) {
  const toast = useToast()
  const [message, setMessage] = useState('')
  const [withLocation, setWithLocation] = useState(true)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(null)

  const send = async () => {
    setBusy(true)
    try {
      let pos = {}
      if (withLocation && navigator.geolocation) {
        pos = await new Promise((res) => navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }), () => res({}), { timeout: 8000 }))
      }
      setSent((await client.post(`/trips/${tripId}/sos`, { message, ...pos })).data)
      toast('SOS sent to your agency')
    } catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }
  if (sent) return (
    <div role="status" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm">
      <p className="font-medium text-red-800">Your agency has been alerted.</p>
      {sent.guides?.length > 0 && <p className="mt-1">Call your guide: {sent.guides.map((g) => `${g.name}${g.phone ? ` — ${g.phone}` : ''}`).join(', ')}</p>}
      <p className="mt-1">If life is in danger, also call the emergency numbers listed on the Emergency page.</p>
    </div>)
  return (
    <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm">
      <h3 className="text-lg text-red-800">Emergency SOS</h3>
      <p className="mt-1 text-ink/70">Sends an immediate alert to your agency. This does not contact the emergency services; call them directly if needed.</p>
      <textarea rows={2} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} aria-label="What is happening?" placeholder="What is happening? (optional)" className="mt-2 w-full rounded-lg border border-sand bg-white px-3 py-2" />
      <label className="mt-1 flex items-center gap-2"><input type="checkbox" checked={withLocation} onChange={(e) => setWithLocation(e.target.checked)} />Include my current location in this alert</label>
      <Button className="mt-2 !bg-red-700" loading={busy} onClick={() => window.confirm('Send an SOS alert to your agency now?') && send()}>Send SOS</Button>
    </div>)
}

export default function EmergencyPage() {
  const { user } = useAuth()
  const { data: contacts, loading } = useFetch('/emergency-contacts', { limit: 50 })
  const tourist = user?.role?.name === 'tourist'
  const { data: trips } = useFetch(tourist ? '/trips/mine' : null)
  const [trip, setTrip] = useState('')
  const active = (trips || []).filter((t) => ['scheduled', 'active'].includes(t.status))
  const chosen = trip || active[0]?.tripId

  return (
    <div className="container-page max-w-3xl py-10">
      <h1 className="text-4xl text-primary">Emergency help</h1>
      <h2 className="mb-3 mt-6 text-2xl">Emergency contacts</h2>
      {loading ? <p>Loading…</p> : !contacts?.length ? <p className="text-ink/70">No contacts have been published yet. Ask your agency for local emergency numbers before you travel.</p> : (
        <ul className="space-y-2">{contacts.map((c) => (
          <li key={c._id} className="card flex flex-wrap items-center gap-3 p-4"><div className="min-w-0 flex-1"><p className="font-medium">{c.name}</p>
            <p className="text-sm text-ink/70">{[c.area, c.description].filter(Boolean).join(' · ')}</p></div>
            <a href={`tel:${c.phone.replace(/[^\d+]/g, '')}`} className="rounded-lg bg-primary px-4 py-2 text-white">{c.phone}</a></li>))}</ul>)}
      <h2 className="mb-3 mt-10 text-2xl">Alert my agency</h2>
      {!user ? <p className="text-sm"><Link to="/login" className="text-secondary underline">Log in</Link> as a traveller to send an SOS from your trip.</p>
        : !tourist ? <p className="text-sm text-ink/70">SOS alerts are sent by travellers on a confirmed trip.</p>
        : !active.length ? <p className="text-sm text-ink/70">You have no upcoming or active trips.</p> : (
          <div className="space-y-3">
            {active.length > 1 && <select aria-label="Trip" value={chosen} onChange={(e) => setTrip(e.target.value)} className="rounded-lg border border-sand px-3 py-2 text-sm">{active.map((t) => <option key={t.tripId} value={t.tripId}>{t.package?.title} ({t.tripId})</option>)}</select>}
            <SosPanel key={chosen} tripId={chosen} />
          </div>)}
    </div>
  )
}
