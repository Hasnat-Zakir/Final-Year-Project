import { useEffect } from 'react'
import { createPortal } from 'react-dom'

export default function Modal({ open, title, onClose, children, wide }) {
  useEffect(() => {
    if (!open) return
    const h = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  // Portal to <body>: dialogs can hold their own <form> (e.g. image upload) and must not be nested in the caller's form.
  return createPortal(
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className={`max-h-[90vh] w-full overflow-y-auto rounded-xl bg-white p-6 ${wide ? 'max-w-4xl' : 'max-w-lg'}`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="text-2xl leading-none text-ink/60">×</button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
