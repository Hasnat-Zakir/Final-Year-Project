import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import { useAuth } from '../../context/AuthContext'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import { useToast } from '../../components/ui/Toast'
import { money, niceLabel, fmtDate } from '../../constants/accommodation'
import { INTERESTS } from '../admin/contentConfigs'

// Public "Plan my trip": the traveller gives a budget, days, group size and interests; the server prices every
// admin-managed route in three styles with live hotel prices and admin rates, and we show what fits.
export default function BudgetPlanner() {
  const toast = useToast()
  const nav = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const { data: settings } = useFetch('/planner/settings')
  // What the visitor typed is kept while they create an account, then restored.
  const [f, setF] = useState(() => {
    const base = { budget: 150000, days: 5, travellers: 2, interests: [], style: '', arrival: 'none' }
    try { return { ...base, ...(JSON.parse(sessionStorage.getItem('planner-draft')) || {}) } } catch { return base }
  })
  const [res, setRes] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const toggleInterest = (i) => setF({ ...f, interests: f.interests.includes(i) ? f.interests.filter((x) => x !== i) : [...f.interests, i] })

  const submit = async (e) => {
    e.preventDefault()
    if (!user) { // planning needs an account with a valid email
      if (authLoading) return
      sessionStorage.setItem('planner-draft', JSON.stringify(f))
      nav('/register', { state: { from: '/plan-trip', reason: 'plan' } })
      return
    }
    sessionStorage.removeItem('planner-draft')
    setBusy(true)
    try {
      const body = { travellers: Number(f.travellers) || 1, interests: f.interests, arrival: f.arrival,
        ...(Number(f.budget) > 0 && { budget: Number(f.budget) }), ...(Number(f.days) > 0 && { days: Number(f.days) }), ...(f.style && { style: f.style }) }
      setRes({ ...(await client.post('/planner/budget', body)).data, asked: body })
      setTimeout(() => document.getElementById('results')?.scrollIntoView({ behavior: 'smooth' }), 50)
    } catch (er) { toast(er.message, 'error') } finally { setBusy(false) }
  }

  const fitting = res?.options.filter((o) => o.recommended) || []
  return (
    <div>
      <section className="bg-navy py-14 text-white">
        <div className="container-page">
          <p className="eyebrow text-accent">Plan my trip</p>
          <h1 className="mt-2 max-w-3xl text-4xl text-white md:text-5xl">A Gilgit-Baltistan trip that fits your budget</h1>
          <p className="mt-3 max-w-2xl text-white/80">Tell us how much you want to spend, for how many days and people. We suggest routes, the places you'll visit and hotels for every night, with a full cost breakdown.</p>
        </div>
      </section>

      <div className="container-page -mt-8 pb-16">
        <form onSubmit={submit} className="card space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Input label="Total budget (PKR)" type="number" min="0" step="1000" value={f.budget} onChange={set('budget')} />
            <Input label="Days (at most)" type="number" min="1" max="30" value={f.days} onChange={set('days')} />
            <Input label="Travellers" type="number" min="1" max="50" value={f.travellers} onChange={set('travellers')} />
            <div><label htmlFor="bp-style" className="mb-1 block text-sm font-medium">Travel style</label>
              <select id="bp-style" value={f.style} onChange={set('style')} className="w-full rounded-lg border border-sand bg-white px-3 py-2 text-sm">
                <option value="">Show me all styles</option>{settings?.styles.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select></div>
          </div>
          <fieldset><legend className="mb-2 text-sm font-medium">What do you enjoy? <span className="font-normal text-ink/50">(optional)</span></legend>
            <div className="flex flex-wrap gap-2">{INTERESTS.map((i) => (
              <button type="button" key={i.value} aria-pressed={f.interests.includes(i.value)} onClick={() => toggleInterest(i.value)}
                className={`rounded-full border px-3 py-1 text-sm ${f.interests.includes(i.value) ? 'border-primary bg-primary text-white' : 'border-sand bg-white text-ink/80 hover:border-primary'}`}>{i.label}</button>))}</div></fieldset>
          <div className="flex flex-wrap items-end gap-4">
            <div><label htmlFor="bp-arrival" className="mb-1 block text-sm font-medium">Include travel from Islamabad?</label>
              <select id="bp-arrival" value={f.arrival} onChange={set('arrival')} className="rounded-lg border border-sand bg-white px-3 py-2 text-sm">
                <option value="none">No, I'm already in Gilgit-Baltistan / arranging it myself</option>
                {settings?.arrival.map((a) => <option key={a.key} value={a.key}>{a.label} · {money(a.perPerson)} pp</option>)}</select></div>
            <div className="ml-auto text-right">
              <Button type="submit" variant="accent" loading={busy}>{user || authLoading ? 'Plan my trip' : 'Create free account to plan my trip'}</Button>
              {!user && !authLoading && <p className="mt-1 text-xs text-ink/60">Already registered? <Link to="/login" state={{ from: '/plan-trip' }} className="font-semibold text-secondary underline">Log in</Link></p>}
            </div>
          </div>
        </form>

        {res && (
          <div id="results" className="mt-10 space-y-6">
            <div>
              <h2 className="text-2xl">{fitting.length ? `${fitting.length} trip${fitting.length === 1 ? '' : 's'} fit your budget` : 'Nothing fits this budget yet'}</h2>
              <p className="text-sm text-ink/70">{res.asked.budget ? `${money(res.asked.budget)} for ${res.asked.travellers} traveller(s)` : `${res.asked.travellers} traveller(s)`}{res.asked.days ? `, up to ${res.asked.days} days` : ''}.
                {!fitting.length && res.options.length > 0 && ` The cheapest option below costs ${money(Math.min(...res.options.map((o) => o.cheapest)))} - try a higher budget, fewer days or more people per room.`}</p>
              {!res.options.length && <p className="card mt-3 p-6 text-ink/70">No routes match. Try more days or fewer interests.</p>}
            </div>
            {res.options.map((o) => <RouteOption key={o.route._id} o={o} asked={res.asked} />)}

            {res.tours.length > 0 && <section>
              <h2 className="text-2xl">Or join a guided tour within your budget</h2>
              <p className="mb-3 text-sm text-ink/70">Price per person from verified agencies; transport, hotels and a guide are arranged for you.</p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{res.tours.map((t) => (
                <Link key={t._id} to={`/packages/${t.slug}`} className="card flex gap-3 p-3 transition hover:shadow-lg">
                  {t.images?.[0] ? <img src={t.images[0]} alt="" className="h-20 w-24 flex-none rounded-lg object-cover" loading="lazy" /> : <span className="h-20 w-24 flex-none rounded-lg bg-mist" />}
                  <div className="min-w-0"><p className="font-semibold text-primary">{t.title}</p>
                    <p className="text-xs text-ink/60">{t.durationDays} days · departs {fmtDate(t.departureDate)}</p>
                    <p className="text-sm"><strong>{money(t.price)}</strong> pp · {money(t.price * res.asked.travellers)} for your group</p></div></Link>))}</div>
            </section>}
            <p className="text-xs text-ink/60">{res.settings.note}</p>
          </div>
        )}
      </div>
    </div>
  )
}

function RouteOption({ o, asked }) {
  const { user } = useAuth()
  const nav = useNavigate()
  const toast = useToast()
  const [style, setStyle] = useState(o.recommended || o.tiers[0]?.style)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const t = o.tiers.find((x) => x.style === style) || o.tiers[0]
  if (!t) return null
  const r = o.route
  const fits = (x) => !asked.budget || x.total <= asked.budget

  const save = async () => {
    setSaving(true)
    try {
      const plan = await client.post('/plans', {
        title: `${r.name} (${t.label})`.slice(0, 120), travellers: asked.travellers,
        notes: `Planned with a budget of ${asked.budget ? money(asked.budget) : 'no limit'}. Estimated ${t.label.toLowerCase()} cost: ${money(t.total)} (${money(t.perPerson)} per person).`,
        days: r.days.map((d, i) => ({ title: d.title, stops: d.destinations.map((x) => ({ destination: x._id, note: '' })), stay: t.nights[i]?.stay?._id || null })),
      })
      toast('Saved to your trip planner'); nav(`/dashboard/plans/${plan.data._id}`)
    } catch (e) { toast(e.message, 'error') } finally { setSaving(false) }
  }

  return (
    <article className="card overflow-hidden">
      <div className="grid md:grid-cols-[18rem_1fr]">
        {r.image ? <img src={r.image} alt="" className="h-48 w-full object-cover md:h-full" loading="lazy" /> : <div className="h-48 bg-mist md:h-full" />}
        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><h3 className="text-2xl">{r.name}</h3>
              <p className="text-sm text-ink/70">{r.days.length} days from {r.startPoint}{r.bestMonths ? ` · best ${r.bestMonths}` : ''}</p></div>
            {o.recommended ? <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">Fits your budget</span>
              : <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">Over budget</span>}
          </div>
          {r.summary && <p className="text-ink/80">{r.summary}</p>}
          <div className="flex flex-wrap gap-1">{r.interests.map((i) => <span key={i} className="rounded-full bg-mist px-2 py-0.5 text-xs capitalize">{i}</span>)}</div>

          <div role="radiogroup" aria-label="Travel style" className="grid gap-2 sm:grid-cols-3">{o.tiers.map((x) => (
            <button key={x.style} role="radio" aria-checked={x.style === style} onClick={() => setStyle(x.style)}
              className={`rounded-xl border p-3 text-left transition ${x.style === style ? 'border-primary ring-2 ring-primary/30' : 'border-sand hover:border-primary/50'}`}>
              <span className="block text-sm font-semibold">{x.label}{o.recommended === x.style && <span className="ml-1 text-xs font-normal text-green-700">· best fit</span>}</span>
              <span className="block text-lg font-semibold text-primary">{money(x.total)}</span>
              <span className={`block text-xs ${fits(x) ? 'text-green-700' : 'text-red-700'}`}>{money(x.perPerson)} pp · {fits(x) ? 'within budget' : `${money(x.total - asked.budget)} over`}</span>
            </button>))}</div>

          <table className="w-full text-sm"><tbody>
            {t.lines.map((l) => <tr key={l.key} className="border-b border-sand"><td className="py-1">{l.label}<span className="ml-2 text-xs text-ink/50">{l.note}</span></td><td className="py-1 text-right">{money(l.amount)}</td></tr>)}
            <tr className="border-b border-sand"><td className="py-1">Safety buffer</td><td className="py-1 text-right">{money(t.buffer)}</td></tr>
            <tr><td className="py-2 font-semibold">Total for {asked.travellers} traveller(s)</td><td className="py-2 text-right font-semibold">{money(t.total)}</td></tr>
          </tbody></table>

          <button type="button" className="text-sm font-semibold text-secondary" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? '▾ Hide' : '▸ Show'} day-by-day plan and hotels</button>
          {open && <ol className="space-y-3">{r.days.map((d, i) => {
            const n = t.nights[i]
            return (
              <li key={i} className="rounded-xl border border-sand p-3">
                <p className="font-semibold text-primary">Day {i + 1} · {d.title}{d.km ? <span className="ml-2 text-xs font-normal text-ink/50">about {d.km} km</span> : null}</p>
                {d.destinations.length > 0 && <p className="text-sm">Visit: {d.destinations.map((x, k) => <span key={x._id}>{k > 0 && ', '}<Link to={`/destinations/${x.slug}`} className="text-secondary underline">{x.name}</Link></span>)}</p>}
                {d.note && <p className="text-xs text-ink/60">{d.note}</p>}
                {i < r.days.length - 1 && <p className="mt-1 text-sm">Night: {n?.stay
                  ? <><Link to={`/stay/${n.stay.slug}`} className="font-medium text-secondary underline">{n.stay.name}</Link> <span className="text-xs text-ink/60">({niceLabel(n.stay.type)}, from {money(n.stay.priceFrom)} a room)</span></>
                  : <span className="text-ink/60">no listed hotel nearby yet - budget includes none</span>}</p>}
              </li>)
          })}</ol>}

          <div className="flex flex-wrap items-center gap-3 border-t border-sand pt-4">
            <Link to={`/plan-trip/book?${new URLSearchParams({ route: r.slug, style: t.style, travellers: String(asked.travellers), arrival: asked.arrival || 'none' })}`}
              className="btn-lift rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-navy shadow-md shadow-accent/30">Book this trip · {t.label}</Link>
            {user?.role?.name === 'tourist' && <Button variant="outline" onClick={save} loading={saving}>Save to my trip planner</Button>}
            {!user && <p className="text-sm text-ink/70">You will be asked to <Link to="/login" state={{ from: '/plan-trip' }} className="font-semibold text-secondary underline">log in</Link> or <Link to="/register" className="font-semibold text-secondary underline">sign up</Link> first.</p>}
            {user && user.role?.name !== 'tourist' && <p className="text-sm text-ink/70">Only tourist accounts can book trips. You are logged in as {niceLabel(user.role.name)}.</p>}
          </div>
        </div>
      </div>
    </article>
  )
}
