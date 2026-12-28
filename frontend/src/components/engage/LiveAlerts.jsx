import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { io } from 'socket.io-client'
import { FiBell, FiX } from 'react-icons/fi'
import client, { SOCKET_ORIGIN, getAccessToken } from '../../api/client'
import { homeFor, useAuth } from '../../context/AuthContext'

// Pop-up cards for new notifications, on every page, as soon as they arrive (new booking request, new message, ...).
// Staff pop-ups stay until closed so nothing is missed; other users' pop-ups close by themselves after a few seconds.
// When staff log in with unread notifications waiting, one summary pop-up tells them.
function beep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx(); const o = ctx.createOscillator(); const g = ctx.createGain()
    o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.08, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35)
    o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.35)
    o.onended = () => ctx.close()
  } catch { /* sound is a bonus; browsers may block it until the visitor has clicked something */ }
}

export default function LiveAlerts() {
  const { user, can } = useAuth()
  const nav = useNavigate()
  const [alerts, setAlerts] = useState([])
  const timers = useRef({})
  const staff = !!user && (can('content:manage') || can('property:moderate') || can('payment:verify:any') || can('agency:moderate'))
  const uid = user?._id

  const dismiss = useCallback((key) => { clearTimeout(timers.current[key]); setAlerts((a) => a.filter((x) => x.key !== key)) }, [])
  const push = useCallback((n, sticky) => {
    const key = n._id || `a-${Date.now()}-${Math.random()}`
    setAlerts((a) => [{ ...n, key }, ...a.filter((x) => x.key !== key)].slice(0, 4))
    if (!sticky) timers.current[key] = setTimeout(() => dismiss(key), 9000)
  }, [dismiss])

  useEffect(() => {
    if (!uid) return undefined
    const s = io(SOCKET_ORIGIN || undefined, { auth: { token: getAccessToken() }, transports: ['websocket'], reconnection: true })
    s.on('notification', (n) => { push(n, staff); beep() })
    s.on('connect_error', () => { s.auth = { token: getAccessToken() } })
    return () => s.close()
  }, [uid, staff, push])

  useEffect(() => {
    if (!uid || !staff || sessionStorage.getItem('alerts-summary') === uid) return
    sessionStorage.setItem('alerts-summary', uid)
    client.get('/notifications', { params: { limit: 1, unread: true } }).then((r) => {
      const n = r.meta?.unread || 0
      if (n > 0) push({ _id: 'summary', title: `You have ${n} unread notification${n > 1 ? 's' : ''}`, message: 'New requests or messages are waiting for you.', link: homeFor(user), summary: true }, true)
    }).catch(() => {})
  }, [uid, staff, user, push])

  const open = async (a) => {
    dismiss(a.key)
    if (a._id && !a.summary) client.patch(`/notifications/${a._id}/read`).catch(() => {})
    if (a.link) nav(a.link)
  }

  if (!alerts.length) return null
  return (
    <div aria-live="polite" className="pointer-events-none fixed right-3 top-3 z-[80] flex w-[min(24rem,calc(100vw-1.5rem))] flex-col gap-2 sm:right-4 sm:top-4">
      {alerts.map((a) => (
        <div key={a.key} role="alert" className="alert-in pointer-events-auto flex gap-3 rounded-xl border border-amber-300 bg-white p-3 shadow-2xl ring-1 ring-black/5">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-navy"><FiBell size={18} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-primary">{a.title}</p>
            {a.message && <p className="mt-0.5 line-clamp-2 text-xs text-ink/70">{a.message}</p>}
            {a.link && <button type="button" onClick={() => open(a)} className="mt-2 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-white">View</button>}
          </div>
          <button type="button" onClick={() => dismiss(a.key)} aria-label="Dismiss" className="self-start rounded p-1 text-ink/50 hover:bg-sand/60"><FiX size={16} /></button>
        </div>
      ))}
    </div>
  )
}
