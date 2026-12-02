import { createContext, useCallback, useContext, useState } from 'react'

const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const push = useCallback((message, type = 'success') => {
    const id = crypto.randomUUID()
    setItems((i) => [...i, { id, message, type }])
    setTimeout(() => setItems((i) => i.filter((t) => t.id !== id)), 4000)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 space-y-2" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`rounded-lg px-4 py-3 text-sm text-white shadow-md ${t.type === 'error' ? 'bg-red-700' : 'bg-primary'}`}>{t.message}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
