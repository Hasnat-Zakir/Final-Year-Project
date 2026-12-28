import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import client from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Skeleton from '../../components/ui/Skeleton'
import { money, niceLabel } from '../../constants/accommodation'
import { StatusBadge } from '../booking/TripBookings'

const todayStr = () => new Date().toISOString().slice(0, 10)
const addDaysStr = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)
const newToken = () => (crypto.randomUUID ? crypto.randomUUID() : `t-${Date.now()}-${Math.random().toString(36).slice(2)}`)

// Review and confirm a planner trip. Prices and hotel availability always come from the server (POST /trip-bookings/quote);
// nothing the browser holds is trusted when the booking is saved.
export default function BookTrip() {
  const { user, loading: authLoading } = useAuth()
  const loc = useLocation()
  const [sp] = useSearchParams()
  const from = loc.pathname + loc.search
  const base = useMemo(() => ({ route: sp.get('route') || '', style: sp.get('style') || '', arrival: sp.get('arrival') || 'none' }), [sp])

  const [startDate, setStartDate] = useState(addDaysStr(14))
  const [travellers, setTravellers] = useState(Math.min(50, Math.max(1, Number(sp.get('travellers')) || 2)))
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [stays, setStays] = useState({})
  const [quote, setQuote] = useState(null)
  const [qErr, setQErr] = useState('')
  const [qBusy, setQBusy] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [done, setDone] = useState(null)
  const token = useRef(newToken())
  const sending = useRef(false)

  const isTourist = user?.role?.name === 'tourist'
  const dateOk = startDate >= todayStr()
  const phoneOk = /^[0-9+\-\s()]{7,20}$/.test(phone.trim())

  useEffect(() => {
    if (!isTourist || !base.route || !base.style || !dateOk || !(travellers >= 1)) return undefined
    let live = true
    setQBusy(true); setQErr('')
    client.post('/trip-bookings/quote', { ...base, startDate, travellers: Number(travellers), stays })
      .then((r) => { if (live) setQuote(r.data) })
      .catch((e) => { if (live) { setQuote(null); setQErr(e.message) } })
      .finally(() => { if (live) setQBusy(false) })
    return () => { live = false }
  }, [isTourist, base, startDate, travellers, stays, dateOk])

  const submit = async (e) => {
    e.preventDefault()
    if (sending.current || !quote?.allAvailable || !phoneOk || !dateOk) return
    sending.current = true; setBusy(true); setErr(null)
    try {
      const r = await client.post('/trip-bookings', { ...base, startDate, travellers: Number(travellers), stays, phone: phone.trim(), note: note.trim(), clientToken: token.current })
      setDone(r.data)
    } catch (er) {
      setErr({ message: er.message, details: er.details })
      setStays((s) => ({ ...s })) // refresh the quote so the unavailable hotel shows
    } finally { sending.current = false; setBusy(false) }
  }

  if (!base.route || !base.style) return <Shell><p className="card p-6">No trip selected. <Link to="/plan-trip" className="font-semibold text-secondary underline">Go back to the planner</Link> and press "Book this trip" on a suggestion.</p></Shell>
  if (authLoading) return <Shell><Skeleton className="h-40 w-full" /></Shell>
  if (!user) return (
    <Shell>
      <div className="card max-w-xl space-y-3 p-6">
        <h2 className="text-2xl">Log in to book this trip</h2>
        <p className="text-ink/80">You need a free tourist account so hotels can reach you and you can follow each request. After logging in you come back to this same trip.</p>
        <div className="flex flex-wrap gap-3">
          <Link to="/login" state={{ from }} className="btn-lift rounded-full bg-primary px-5 py-2 text-sm font-semibold text-white">Log in</Link>
          <Link to="/register" state={{ from }} className="btn-lift rounded-full border border-primary px-5 py-2 text-sm font-semibold text-primary">Create an account</Link>
        </div>
      </div>
    </Shell>
  )
  if (!isTourist) return (
    <Shell>
      <div className="card max-w-xl space-y-2 p-6" role="alert">
        <h2 className="text-2xl">Only tourist accounts can book trips</h2>
        <p className="text-ink/80">You are logged in as <strong>{niceLabel(user.role.name)}</strong>. To book a trip, log out and sign in with (or create) a tourist account.</p>
        <Link to="/plan-trip" className="inline-block text-sm font-semibold text-secondary underline">Back to the planner</Link>
      </div>
    </Shell>
  )

  if (done) return <Success b={done} />

  const q = quote
  const segFor = (night) => q?.segments.find((s) => night >= s.firstNight && night <= s.lastNight)
  return (
    <Shell>
      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <section className="card space-y-4 p-5">
            <h2 className="text-xl">Your trip details</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="Start date" type="date" min={todayStr()} value={startDate} onChange={(e) => setStartDate(e.target.value)} required error={!dateOk ? 'Choose today or a later date' : ''} />
              <Input label="Travellers" type="number" min="1" max="50" value={travellers} onChange={(e) => setTravellers(e.target.value)} required />
              <Input label="Rooms" value={q ? `${q.rooms} room${q.rooms > 1 ? 's' : ''}` : '-'} readOnly aria-readonly="true" className="[&_input]:bg-mist" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Your phone number" type="tel" inputMode="tel" autoComplete="tel" placeholder="+92 300 1234567" value={phone} onChange={(e) => setPhone(e.target.value)} required
                error={phone && !phoneOk ? 'Enter a valid phone number' : ''} />
              <div><label htmlFor="bt-note" className="mb-1 block text-sm font-medium">Note for the hotels <span className="font-normal text-ink/50">(optional)</span></label>
                <textarea id="bt-note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className="w-full rounded-lg border border-sand bg-white px-3 py-2 text-sm" /></div>
            </div>
          </section>

          {qErr && <p role="alert" className="card border-red-200 p-4 text-sm text-red-700">{qErr}</p>}
          {!q && !qErr && <Skeleton className="h-64 w-full" />}
          {q && (
            <section className="card space-y-4 p-5" aria-busy={qBusy}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-xl">{q.route.name} <span className="text-base font-normal text-ink/60">· {q.styleLabel}</span></h2>
                <p className="text-sm text-ink/70">{q.startDate} to {q.endDate}</p>
              </div>
              <ol className="space-y-3">
                {q.days.map((d, i) => {
                  const n = q.nights[i]
                  const seg = n && segFor(n.night)
                  const bad = seg && !seg.available
                  return (
                    <li key={d.day} className="rounded-xl border border-sand p-3">
                      <p className="font-semibold text-primary">Day {d.day} · {d.date} · {d.title}{d.km ? <span className="ml-2 text-xs font-normal text-ink/50">about {d.km} km by road</span> : null}</p>
                      {d.destinations.length > 0 && <p className="text-sm">Visit: {d.destinations.map((x) => x.name).join(', ')}</p>}
                      {n && (
                        <div className="mt-2 text-sm">
                          <label htmlFor={`night-${n.night}`} className="font-medium">Night {n.night} hotel</label>
                          {n.options.length ? (
                            <select id={`night-${n.night}`} value={n.stay?._id || ''} onChange={(e) => setStays({ ...stays, [n.night]: e.target.value })}
                              className="mt-1 w-full rounded-lg border border-sand bg-white px-3 py-2 text-sm">
                              {n.options.map((o) => <option key={o._id} value={o._id}>{o.name} ({niceLabel(o.type)}) · from {money(o.priceFrom)} a room</option>)}
                            </select>
                          ) : <p className="text-ink/60">No hotel listed nearby. You arrange this night yourself.</p>}
                          {seg && !bad && <p className="mt-1 text-xs text-green-800">{seg.room.name} available · {seg.units} room{seg.units > 1 ? 's' : ''} · {money(seg.cost)} for {seg.nights} night{seg.nights > 1 ? 's' : ''}</p>}
                          {bad && <p role="alert" className="mt-1 text-xs font-semibold text-red-700">Not available on these dates. Please choose another hotel above.</p>}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>
            </section>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {q && (
            <div className="card space-y-3 p-5">
              <h2 className="text-xl">Cost</h2>
              <table className="w-full text-sm"><tbody>
                {q.lines.map((l) => (
                  <tr key={l.key} className="border-b border-sand align-top">
                    <td className="py-1.5">{l.label}
                      <span className={`ml-1 inline-block rounded px-1.5 text-[10px] font-semibold ${l.estimate ? 'bg-amber-100 text-amber-800' : 'bg-mist text-primary'}`}>{l.estimate ? 'Estimate · not booked' : 'Requested · not confirmed'}</span></td>
                    <td className="py-1.5 pl-2 text-right">{money(l.amount)}</td>
                  </tr>))}
                <tr className="border-b border-sand"><td className="py-1.5">Safety buffer</td><td className="py-1.5 text-right">{money(q.buffer)}</td></tr>
                <tr><td className="py-2 font-semibold">Total</td><td className="whitespace-nowrap py-2 text-right text-lg font-semibold">{money(q.total)}</td></tr>
              </tbody></table>
              <p className="text-xs text-ink/70">Only the hotels are requested through this site. Transport, food and entry fees are estimates and are not booked. Payment is arranged directly with each property; there is no online payment.</p>
            </div>
          )}
          {err && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <p className="font-semibold">{err.message}</p>
              {err.details?.map((d, i) => <p key={i}>{d.hotel}: nights {d.nights[0]}{d.nights[1] !== d.nights[0] ? `-${d.nights[1]}` : ''}</p>)}
            </div>
          )}
          <Button type="submit" variant="accent" loading={busy} disabled={!q || qBusy || !q.allAvailable || !phoneOk || !dateOk} className="w-full !py-3">Confirm booking request</Button>
          {q && !q.allAvailable && <p className="text-xs text-red-700">Choose another hotel for the nights marked unavailable to continue.</p>}
          <p className="text-xs text-ink/60">Each hotel owner accepts or declines separately. Your trip is "Confirmed" only when every hotel has accepted.</p>
        </aside>
      </form>
    </Shell>
  )
}

function Shell({ children }) {
  return (
    <div>
      <section className="bg-navy py-10 text-white"><div className="container-page"><p className="eyebrow text-accent">Book this trip</p><h1 className="mt-1 text-3xl text-white md:text-4xl">Review your trip</h1></div></section>
      <div className="container-page py-8">{children}</div>
    </div>
  )
}

function Success({ b }) {
  return (
    <Shell>
      <div className="card mx-auto max-w-2xl space-y-4 p-6 text-center" role="status">
        <p className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-3xl text-green-700" aria-hidden>✓</p>
        <h2 className="text-3xl">Booking request sent</h2>
        <p className="text-ink/80">Your reference number</p>
        <p className="font-mono text-3xl font-bold tracking-wider text-primary">{b.reference}</p>
        <ul className="divide-y divide-sand rounded-xl border border-sand text-left text-sm">
          {b.stays.map((s) => (
            <li key={s.firstNight} className="flex items-center justify-between gap-3 p-3">
              <span><strong>{s.propertyName}</strong><br /><span className="text-ink/60">night{s.lastNight > s.firstNight ? 's' : ''} {s.firstNight}{s.lastNight > s.firstNight ? `-${s.lastNight}` : ''}</span></span>
              <StatusBadge status={s.status} label={s.statusLabel} />
            </li>))}
        </ul>
        <p className="text-sm text-ink/70">Each hotel will accept or decline. Your trip becomes <strong>Confirmed</strong> when all of them accept. Payment is arranged directly with the property.</p>
        <Link to="/dashboard/trip-bookings" className="btn-lift inline-block rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white">Track this booking</Link>
      </div>
    </Shell>
  )
}
