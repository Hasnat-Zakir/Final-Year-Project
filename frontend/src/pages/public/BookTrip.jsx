import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import client from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Skeleton from '../../components/ui/Skeleton'
import { money, niceLabel } from '../../constants/accommodation'
import { StatusBadge } from '../booking/TripBookings'
import useFetch from '../../hooks/useFetch'
import { METHOD_LABEL } from '../../constants/booking'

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
  const [tried, setTried] = useState(false)
  // Payment proof: where the tourist sent money, the transaction ID and a screenshot of the transfer.
  const { data: accounts, loading: accLoading } = useFetch('/payment-methods')
  const payNeeded = !!accounts?.length
  const [method, setMethod] = useState('')
  const [txRef, setTxRef] = useState('')
  const [proof, setProof] = useState(null)
  const payMissing = payNeeded ? [!method && 'choose the account you paid', txRef.trim().length < 4 && 'enter the transaction ID', !proof && 'attach the payment screenshot'].filter(Boolean) : []
  const account = accounts?.find((x) => x.type === method)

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
    if (sending.current) return
    setTried(true)
    if (!phoneOk) { document.querySelector('input[type="tel"]')?.focus(); return }
    if (!quote || !dateOk) return
    if (payMissing.length) { document.getElementById('payment-box')?.scrollIntoView({ block: 'center' }); return }
    sending.current = true; setBusy(true); setErr(null)
    try {
      const fd = new FormData()
      Object.entries({ ...base, startDate, travellers: Number(travellers), phone: phone.trim(), note: note.trim(), clientToken: token.current, stays: JSON.stringify(stays) }).forEach(([k, v]) => fd.append(k, String(v)))
      if (payNeeded) fd.append('method', method)
      if (txRef.trim()) fd.append('transactionRef', txRef.trim())
      if (proof) fd.append('file', proof)
      const r = await client.post('/trip-bookings', fd)
      setDone(r.data)
    } catch (er) {
      setErr({ message: er.message })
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
  return (
    <Shell>
      <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <section className="card space-y-4 p-5">
            <h2 className="text-xl">Your trip details</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="Start date" type="date" min={todayStr()} value={startDate} onChange={(e) => setStartDate(e.target.value)} required error={!dateOk ? 'Choose today or a later date' : ''} />
              <Input label="Travellers" type="number" min="1" max="50" value={travellers} onChange={(e) => setTravellers(e.target.value)} required />
              <Input label="Rooms (estimate)" value={q ? `${q.rooms} room${q.rooms > 1 ? 's' : ''}` : '-'} readOnly aria-readonly="true" className="[&_input]:bg-mist" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Your phone number" type="tel" inputMode="tel" autoComplete="tel" placeholder="+92 300 1234567" value={phone} onChange={(e) => setPhone(e.target.value)} required
                error={(phone || tried) && !phoneOk ? (phone ? 'Enter a valid phone number' : 'Please enter your phone number so the team can reach you') : ''} />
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
                  return (
                    <li key={d.day} className="rounded-xl border border-sand p-3">
                      <p className="font-semibold text-primary">Day {d.day} · {d.date} · {d.title}{d.km ? <span className="ml-2 text-xs font-normal text-ink/50">about {d.km} km by road</span> : null}</p>
                      {d.destinations.length > 0 && <p className="text-sm">Visit: {d.destinations.map((x) => x.name).join(', ')}</p>}
                      {n && (
                        <div className="mt-2 text-sm">
                          <label htmlFor={`night-${n.night}`} className="font-medium">Night {n.night} hotel (your plan)</label>
                          {n.options.length ? (
                            <select id={`night-${n.night}`} value={n.stay?._id || ''} onChange={(e) => setStays({ ...stays, [n.night]: e.target.value })}
                              className="mt-1 w-full rounded-lg border border-sand bg-white px-3 py-2 text-sm">
                              {n.options.map((o) => <option key={o._id} value={o._id}>{o.name} ({niceLabel(o.type)}) · from {money(o.priceFrom)} a room</option>)}
                            </select>
                          ) : <p className="text-ink/60">No hotel listed nearby. You arrange this night yourself.</p>}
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
                      <span className="ml-1 inline-block rounded bg-amber-100 px-1.5 text-[10px] font-semibold text-amber-800">Estimate</span></td>
                    <td className="py-1.5 pl-2 text-right">{money(l.amount)}</td>
                  </tr>))}
                <tr className="border-b border-sand"><td className="py-1.5">Safety buffer</td><td className="py-1.5 text-right">{money(q.buffer)}</td></tr>
                <tr><td className="py-2 font-semibold">Total</td><td className="whitespace-nowrap py-2 text-right text-lg font-semibold">{money(q.total)}</td></tr>
              </tbody></table>
              <p className="text-xs text-ink/70">All figures are estimates. Hotels, transport, food and entry fees are not booked through this site. Payment is made by you through a bank or mobile-wallet transfer and checked by our team; there is no online card payment.</p>
            </div>
          )}
          {!accLoading && (
            <div id="payment-box" className={`card space-y-3 p-5 ${tried && payMissing.length ? 'ring-2 ring-red-300' : ''}`}>
              <h2 className="text-xl">Payment</h2>
              {q && (
                <div className="rounded-xl bg-amber-50 p-3 text-center ring-1 ring-amber-200">
                  <p className="text-xs text-amber-900/80">To confirm your request, send {q.advancePercent}% of the estimated total ({money(q.total)})</p>
                  <p className="text-2xl font-bold text-amber-900">{money(q.advance)}</p>
                </div>
              )}
              <p className="text-sm text-ink/80">{payNeeded ? 'Send exactly this amount to one of these accounts, then enter the transaction ID and attach a screenshot of the transfer.' : 'Payment account details are not set up on the website yet. You can send your request now; our team will contact you with the account details. If you have already paid, attach the screenshot below.'} <strong>Never share your PIN, OTP or card details.</strong></p>
              {payNeeded && <div className="space-y-2">{accounts.map((x) => (
                <label key={x.type} className={`block cursor-pointer rounded-xl border p-3 text-sm ${method === x.type ? 'border-primary bg-mist' : 'border-sand'}`}>
                  <span className="flex items-center gap-2 font-semibold"><input type="radio" name="pay-method" value={x.type} checked={method === x.type} onChange={() => setMethod(x.type)} />{METHOD_LABEL[x.type]}</span>
                  <span className="mt-1 block pl-6 text-ink/80">Account title: <strong>{x.accountTitle}</strong></span>
                  <span className="block pl-6 text-ink/80">{x.type === 'bank_transfer' ? 'Account number' : 'Mobile number'}: <strong>{x.accountNumber}</strong></span>
                  {x.bankName && <span className="block pl-6 text-ink/80">Bank: {x.bankName}{x.branch ? `, ${x.branch}` : ''}</span>}
                  {x.iban && <span className="block pl-6 text-ink/80">IBAN: {x.iban}</span>}
                  {x.instructions && <span className="block pl-6 text-xs text-ink/60">{x.instructions}</span>}
                  {x.qrImage && method === x.type && <img src={x.qrImage} alt={`${METHOD_LABEL[x.type]} QR code`} className="mt-2 ml-6 h-28 w-28" />}
                </label>))}</div>}
              <Input label={payNeeded ? 'Transaction ID' : 'Transaction ID (optional)'} value={txRef} onChange={(e) => setTxRef(e.target.value)} placeholder="e.g. 12345678901" />
              <div>
                <label htmlFor="pay-proof" className="mb-1 block text-sm font-medium">Payment screenshot{payNeeded ? '' : ' (optional)'} (image or PDF, max 8 MB)</label>
                <input id="pay-proof" type="file" accept="image/*,application/pdf" onChange={(e) => setProof(e.target.files[0] || null)} className="text-sm" />
              </div>
              {tried && payMissing.length > 0 && <p role="alert" className="text-sm text-red-700">Before confirming, please {payMissing.length > 1 ? `${payMissing.slice(0, -1).join(', ')} and ${payMissing[payMissing.length - 1]}` : payMissing[0]}.</p>}
            </div>
          )}
          {err && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <p className="font-semibold">{err.message}</p>
            </div>
          )}
          <Button type="submit" variant="accent" loading={busy} disabled={!q || qBusy || !dateOk} className="w-full !py-3">Confirm booking request</Button>
          {(!q || qBusy || !dateOk) && <p role="status" className="text-xs text-red-700">{!dateOk ? 'Choose today or a later start date.' : qErr ? `Cannot confirm yet: ${qErr}` : 'Calculating your price, please wait a moment…'}</p>}
          <p className="text-xs text-ink/60">Our team reviews every request. Your trip is booked as soon as an administrator confirms it.</p>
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
        <p className="text-sm text-ink/70">Status: <StatusBadge status={b.status} label="Waiting for admin confirmation" /></p>
        <p className="text-sm text-ink/70">An administrator will review your request. As soon as it is confirmed you will see <strong>"Your trip is booked"</strong> in your account and get a notification.</p>
        <Link to="/dashboard/trip-bookings" className="btn-lift inline-block rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white">Track this booking</Link>
      </div>
    </Shell>
  )
}
