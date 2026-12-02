export default function Input({ label, error, id, className = '', ...props }) {
  const inputId = id || props.name
  return (
    <div className={className}>
      {label && <label htmlFor={inputId} className="mb-1 block text-sm font-medium">{label}</label>}
      <input id={inputId} aria-invalid={!!error} {...props}
        className="w-full rounded-lg border border-sand bg-white px-3 py-2 text-sm placeholder:text-ink/40 focus:border-secondary focus:outline-none focus:ring-1 focus:ring-secondary" />
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  )
}
