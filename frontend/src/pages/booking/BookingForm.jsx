import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import client from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import { useToast } from '../../components/ui/Toast'
import { money } from '../../constants/accommodation'

// Tourist booking request for a tour package. Nothing is charged: the agency must accept, then you pay manually.
export default function BookingForm({ pkg }) {
  const { user } = useAuth()
  const toast = useToast()
  const nav = useNavigate()
  const loc = useLocation()
  const [seats, setSeats] = useState(1)
  const [travellers, setTravellers] = useState([{ name: '', age: '' }])
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  if (pkg.availableSeats === 0) return <p className="mt-10 rounded-xl border border-sand p-5 text-red-700">This tour is sold out.</p>
  if (!user) return <section className="mt-10 rounded-xl border border-sand p-5"><h2 className="text-xl">Book this tour</h2>
    <p className="mt-1 text-sm"><Link className="text-secondary underline" to="/login" state={{ from: loc.pathname }}>Log in</Link> or <Link className="text-secondary underline" to="/register">register</Link> as a tourist to request seats.</p></section>
  if (user.role.name !== 'tourist') return <section className="mt-10 rounded-xl border border-sand p-5 text-sm">Only tourist accounts can book tours.</section>

  const setCount = (n) => {
    const v = Math.max(1, Math.min(n, pkg.availableSeats, 20))
    setSeats(v)
    setTravellers((t) => Array.from({ length: v }, (_, i) => t[i] || { name: '', age: '' }))
  }
  const upd = (i, patch) => setTravellers((t) => t.map((x, n) => (n === i ? { ...x, ...patch } : x)))

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErrors({})
    try {
      await client.post('/bookings', {
        package: pkg._id, seats, phone, note: note || undefined,
        travellers: travellers.map((t) => ({ name: t.name, ...(t.age !== '' && { age: Number(t.age) }) })),
      })
      toast('Request sent. You can pay once the agency accepts it.')
      nav('/dashboard/bookings')
    } catch (er) {
      toast(er.message, 'error')
      if (er.details) setErrors(Object.fromEntries(er.details.map((d) => [d.field, d.message])))
    } finally { setBusy(false) }
  }

  return (
    <section className="mt-10 rounded-xl border border-sand p-5">
      <h2 className="text-xl">Request seats</h2>
      <p className="mt-1 text-sm text-ink/70">Your seats are reserved only when the agency accepts. You then pay manually (Easypaisa, JazzCash or bank transfer) and upload your receipt.</p>
      <form onSubmit={submit} className="mt-4 max-w-xl space-y-3">
        <Input label="Number of seats" type="number" min="1" max={Math.min(pkg.availableSeats, 20)} value={seats} onChange={(e) => setCount(Number(e.target.value) || 1)} />
        {travellers.map((t, i) => (
          <div key={i} className="grid gap-3 sm:grid-cols-3">
            <Input className="sm:col-span-2" label={`Traveller ${i + 1} name`} value={t.name} onChange={(e) => upd(i, { name: e.target.value })} required error={errors[`travellers.${i}.name`]} />
            <Input label="Age" type="number" min="0" max="120" value={t.age} onChange={(e) => upd(i, { age: e.target.value })} />
          </div>
        ))}
        <Input label="Contact phone" value={phone} onChange={(e) => setPhone(e.target.value)} required error={errors.phone} placeholder="0300 1234567" />
        <div><label className="mb-1 block text-sm font-medium">Note to the agency (optional)</label>
          <textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="w-full rounded-lg border border-sand bg-white px-3 py-2 text-sm" /></div>
        <p className="text-lg">Total: <strong>{money(pkg.price * seats)}</strong></p>
        <Button type="submit" loading={busy}>Send booking request</Button>
      </form>
    </section>
  )
}
