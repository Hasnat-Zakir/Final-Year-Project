const variants = {
  primary: 'bg-primary text-white hover:bg-primary/90',
  accent: 'bg-accent text-navy shadow-md shadow-accent/30 hover:brightness-105',
  secondary: 'bg-secondary text-white hover:bg-secondary/90',
  outline: 'border border-primary text-primary hover:bg-primary/5',
  ghost: 'text-ink hover:bg-sand/60',
  danger: 'bg-red-700 text-white hover:bg-red-800',
}

export default function Button({ variant = 'primary', loading, className = '', children, ...props }) {
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={`btn-lift inline-flex items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    >
      {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
      {children}
    </button>
  )
}
