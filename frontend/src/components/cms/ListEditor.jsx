import Button from '../ui/Button'

// Generic editable/reorderable list. `render(item, update)` draws the fields of one row.
export default function ListEditor({ items, onChange, render, blank, addLabel = 'Add', max = 50 }) {
  const set = (i, patch) => onChange(items.map((it, n) => (n === i ? { ...it, ...patch } : it)))
  const move = (i, d) => {
    const j = i + d
    if (j < 0 || j >= items.length) return
    const next = [...items]; [next[i], next[j]] = [next[j], next[i]]; onChange(next)
  }
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i} className="rounded-lg border border-sand p-3">
          <div className="grid gap-3 sm:grid-cols-2">{render(it, (patch) => set(i, patch), i)}</div>
          <div className="mt-2 flex gap-3 text-sm">
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="text-secondary disabled:opacity-30" aria-label="Move up">↑ Up</button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} className="text-secondary disabled:opacity-30" aria-label="Move down">↓ Down</button>
            <button type="button" onClick={() => onChange(items.filter((_, n) => n !== i))} className="ml-auto text-red-700">Remove</button>
          </div>
        </div>
      ))}
      {items.length < max && <Button type="button" variant="outline" onClick={() => onChange([...items, blank()])}>{addLabel}</Button>}
    </div>
  )
}
