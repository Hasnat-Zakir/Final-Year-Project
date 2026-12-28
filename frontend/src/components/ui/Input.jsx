import { useId, useState } from 'react'
import { FiEye, FiEyeOff } from 'react-icons/fi'

export default function Input({ label, error, id, className = '', ...props }) {
  const autoId = useId()
  // Always link the label to its field (screen readers, and clicking the label focuses the input).
  const inputId = id || props.name || autoId
  const [shown, setShown] = useState(false)
  const isPassword = props.type === 'password'
  return (
    <div className={className}>
      {label && <label htmlFor={inputId} className="mb-1 block text-sm font-medium">{label}</label>}
      <div className="relative">
        <input id={inputId} aria-invalid={!!error} {...props} type={isPassword && shown ? 'text' : props.type}
          className={`w-full rounded-lg border bg-white px-3 py-2 text-sm placeholder:text-ink/40 focus:outline-none focus:ring-1 ${error ? 'border-red-500 focus:border-red-600 focus:ring-red-600' : 'border-sand focus:border-secondary focus:ring-secondary'} ${isPassword ? 'pr-11' : ''}`} />
        {isPassword && (
          <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink/60 hover:text-primary">
            {shown ? <FiEyeOff size={18} /> : <FiEye size={18} />}
          </button>)}
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  )
}
