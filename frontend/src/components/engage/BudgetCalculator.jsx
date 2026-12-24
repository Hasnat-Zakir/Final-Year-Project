import { useMemo, useState } from 'react'
import useFetch from '../../hooks/useFetch'
import Input from '../ui/Input'
import { money } from '../../constants/accommodation'

const n = (v) => Math.max(0, Number(v) || 0)

// Transparent estimate: every rate is entered by the traveller. The only suggestion is the average listed price on this site.
export default function BudgetCalculator({ initial = {} }) {
  const { data: lodging } = useFetch('/planner/lodging-prices')
  const [v, setV] = useState({ days: initial.days || 3, travellers: initial.travellers || 2, rooms: '', nightly: '', food: '', km: initial.km || '', perKm: '', activities: '', other: '', buffer: 10 })
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value })
  const t = useMemo(() => {
    const nights = Math.max(n(v.days) - 1, 0)
    const rooms = n(v.rooms) || Math.ceil(n(v.travellers) / 2)
    // Nights with a stay chosen in the planner use that stay's lowest room price; the rest use the rate typed here.
    const chosen = (initial.stayPrices || []).slice(0, nights).filter((x) => x > 0)
    const perRoom = chosen.reduce((s, x) => s + x, 0) + (nights - chosen.length) * n(v.nightly)
    const lines = [
      ['Accommodation', perRoom * rooms, `${nights} night(s) × ${rooms} room(s)${chosen.length ? ` · ${chosen.length} night(s) priced from your chosen stays` : ''}`],
      ['Food', n(v.days) * n(v.travellers) * n(v.food), `${n(v.days)} day(s) × ${n(v.travellers)} traveller(s)`],
      ['Transport', n(v.km) * n(v.perKm), `${n(v.km)} km × ${money(n(v.perKm))}/km`],
      ['Activities & fees', n(v.travellers) * n(v.activities), `${n(v.travellers)} traveller(s)`],
      ['Other', n(v.other), 'lump sum'],
    ]
    const sub = lines.reduce((s, l) => s + l[1], 0)
    const buffer = Math.round(sub * n(v.buffer) / 100)
    return { lines, sub, buffer, total: sub + buffer, perPerson: n(v.travellers) ? Math.round((sub + buffer) / n(v.travellers)) : 0 }
  }, [v, initial.stayPrices])

  return (
    <section aria-labelledby="budget-h" className="rounded-xl border border-sand p-4">
      <h2 id="budget-h" className="text-xl">Budget estimate</h2>
      <p className="mb-3 text-sm text-ink/70">Enter the rates you expect to pay. These are your own estimates, not quotes.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Input label="Days" type="number" min="1" value={v.days} onChange={set('days')} />
        <Input label="Travellers" type="number" min="1" value={v.travellers} onChange={set('travellers')} />
        <Input label="Rooms (blank = 2 per room)" type="number" min="0" value={v.rooms} onChange={set('rooms')} />
        <div><Input label={initial.stayPrices?.some((x) => x > 0) ? 'Room price for nights without a chosen stay (PKR)' : 'Room price per night (PKR)'} type="number" min="0" value={v.nightly} onChange={set('nightly')} />
          {lodging?.avg && <button type="button" className="mt-1 text-xs text-secondary underline" onClick={() => setV({ ...v, nightly: lodging.avg })}>Use average listed price ({money(lodging.avg)}, {lodging.count} listings)</button>}</div>
        <Input label="Food per person per day (PKR)" type="number" min="0" value={v.food} onChange={set('food')} />
        <Input label="Driving distance (km)" type="number" min="0" value={v.km} onChange={set('km')} />
        <Input label="Transport cost per km (PKR)" type="number" min="0" value={v.perKm} onChange={set('perKm')} />
        <Input label="Activities / entry fees per person (PKR)" type="number" min="0" value={v.activities} onChange={set('activities')} />
        <Input label="Other costs (PKR)" type="number" min="0" value={v.other} onChange={set('other')} />
        <Input label="Safety buffer (%)" type="number" min="0" max="100" value={v.buffer} onChange={set('buffer')} />
      </div>
      <table className="mt-4 w-full text-sm"><tbody>
        {t.lines.map(([l, a, note]) => <tr key={l} className="border-b border-sand"><td className="py-1">{l}<span className="ml-2 text-xs text-ink/50">{note}</span></td><td className="py-1 text-right">{money(a)}</td></tr>)}
        <tr className="border-b border-sand"><td className="py-1">Buffer ({n(v.buffer)}%)</td><td className="py-1 text-right">{money(t.buffer)}</td></tr>
        <tr className="text-lg"><td className="py-2 font-medium">Estimated total</td><td className="py-2 text-right font-medium">{money(t.total)}</td></tr>
        <tr><td className="text-ink/70">Per person</td><td className="text-right">{money(t.perPerson)}</td></tr>
      </tbody></table>
    </section>
  )
}
