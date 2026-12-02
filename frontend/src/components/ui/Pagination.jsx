import Button from './Button'

export default function Pagination({ meta, onChange }) {
  if (!meta || meta.pages <= 1) return null
  return (
    <nav className="mt-6 flex items-center justify-center gap-3" aria-label="Pagination">
      <Button variant="outline" disabled={meta.page <= 1} onClick={() => onChange(meta.page - 1)}>Previous</Button>
      <span className="text-sm">Page {meta.page} of {meta.pages}</span>
      <Button variant="outline" disabled={meta.page >= meta.pages} onClick={() => onChange(meta.page + 1)}>Next</Button>
    </nav>
  )
}
