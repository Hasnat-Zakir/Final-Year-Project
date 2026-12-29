import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { FiMessageCircle, FiX, FiSend } from 'react-icons/fi'
import client from '../../api/client'
import { useAuth } from '../../context/AuthContext'

// "Message us" button and form for website visitors. The message reaches the admins straight away (pop-up, bell, Messages page).
export default function ContactWidget() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [f, setF] = useState({ name: '', email: '', phone: '', message: '', website: '' })
  const first = useRef(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  useEffect(() => { if (user) setF((x) => ({ ...x, name: x.name || user.name || '', email: x.email || user.email || '', phone: x.phone || user.phone || '' })) }, [user])
  useEffect(() => {
    if (!open) return undefined
    first.current?.focus()
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [open])

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try {
      await client.post('/contact', { name: f.name, email: f.email, phone: f.phone, message: f.message, website: f.website, page: pathname })
      setSent(true); setF((x) => ({ ...x, message: '' }))
    } catch (er) { setErr(er.details?.[0]?.message || er.message) } finally { setBusy(false) }
  }
  const field = 'w-full rounded-lg border border-sand bg-white px-3 py-2 text-sm focus:border-secondary focus:outline-none focus:ring-1 focus:ring-secondary'

  return (
    <>
      <button type="button" onClick={() => { setOpen(!open); setSent(false) }} aria-label="Message us" aria-expanded={open} title="Message us"
        className="group relative flex h-11 w-11 items-center justify-center rounded-full bg-accent text-navy shadow-lg shadow-black/20 ring-2 ring-white/70 transition hover:scale-105">
        {open ? <FiX size={20} /> : <FiMessageCircle size={20} />}
        <span className="pointer-events-none absolute right-14 whitespace-nowrap rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow transition group-hover:opacity-100">Message us</span>
      </button>
      {open && (
        <div role="dialog" aria-label="Send us a message" className="floating-fab alert-in fixed bottom-[8.5rem] right-3 z-40 max-h-[calc(100dvh-10rem)] w-[min(22rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-sand bg-white p-4 shadow-2xl sm:right-6">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div><p className="font-serif text-lg text-primary">Talk to us</p><p className="text-xs text-ink/60">Questions about a trip, a booking or anything else? Send a message and our team will reply.</p></div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded p-1 text-ink/50 hover:bg-sand/60"><FiX size={18} /></button>
          </div>
          {sent ? (
            <div role="status" className="space-y-2 py-4 text-center">
              <p className="text-3xl" aria-hidden>✅</p>
              <p className="font-semibold text-primary">Message sent. Thank you!</p>
              <p className="text-sm text-ink/70">We will reply on the email or phone number you gave.</p>
              <button type="button" onClick={() => setSent(false)} className="text-sm font-semibold text-secondary underline">Send another message</button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-2">
              <input ref={first} className={field} placeholder="Your name" aria-label="Your name" value={f.name} onChange={set('name')} required minLength={2} maxLength={80} autoComplete="name" />
              <div className="grid grid-cols-2 gap-2">
                <input className={field} type="email" placeholder="Email" aria-label="Email" value={f.email} onChange={set('email')} maxLength={120} autoComplete="email" />
                <input className={field} type="tel" placeholder="Phone" aria-label="Phone" value={f.phone} onChange={set('phone')} maxLength={20} autoComplete="tel" />
              </div>
              <p className="text-[11px] text-ink/50">Email or phone is needed so we can reply.</p>
              <textarea className={field} rows={4} placeholder="Your message" aria-label="Your message" value={f.message} onChange={set('message')} required minLength={5} maxLength={1500} />
              <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={set('website')} className="absolute -left-[9999px] h-0 w-0 opacity-0" />
              {err && <p role="alert" className="text-xs text-red-700">{err}</p>}
              <button type="submit" disabled={busy || (!f.email && !f.phone)} className="btn-lift flex w-full items-center justify-center gap-2 rounded-full bg-primary py-2.5 text-sm font-semibold text-white disabled:opacity-60"><FiSend size={16} />{busy ? 'Sending…' : 'Send message'}</button>
              {!f.email && !f.phone && <p className="text-xs text-ink/60">Please add your email or phone number so we can reply.</p>}
            </form>
          )}
        </div>
      )}
    </>
  )
}
