import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { io } from 'socket.io-client'
import { FiBell, FiX } from 'react-icons/fi'
import client, { SOCKET_ORIGIN, getAccessToken } from '../../api/client'

// Bell with unread count. New notifications arrive live over the user's private socket channel.
export default function NotificationBell({ basePath }) {
  const [items, setItems] = useState([])
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)

  const load = useCallback(() => client.get('/notifications', { params: { limit: 8 } }).then((r) => { setItems(r.data); setUnread(r.meta.unread) }).catch(() => {}), [])
  useEffect(() => {
    load()
    const s = io(SOCKET_ORIGIN || undefined, { auth: { token: getAccessToken() }, transports: ['websocket'], reconnection: true })
    s.on('notification', () => load())
    s.on('connect_error', () => { s.auth = { token: getAccessToken() } }) // pick up refreshed token on retry
    return () => s.close()
  }, [load])

  const box = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', away); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc) }
  }, [open])

  const readAll = async () => { await client.post('/notifications/read-all'); load() }
  const readOne = async (n) => { if (!n.readAt) await client.patch(`/notifications/${n._id}/read`); setOpen(false); load() }

  return (
    <div className="relative" ref={box}>
      <button onClick={() => setOpen(!open)} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={open} className="relative rounded-lg p-2 hover:bg-sand/60">
        <FiBell size={20} />{unread > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-1 w-80 max-w-[90vw] rounded-xl border border-sand bg-white p-2 shadow-lg">
          <div className="flex items-center justify-between px-2 py-1"><span className="text-sm font-medium">Notifications</span><span className="flex items-center gap-2">{unread > 0 && <button className="text-xs text-secondary" onClick={readAll}>Mark all read</button>}<button type="button" aria-label="Close notifications" onClick={() => setOpen(false)} className="rounded p-1 hover:bg-sand/60"><FiX size={16} /></button></span></div>
          {!items.length ? <p className="p-3 text-sm text-ink/60">You&apos;re all caught up.</p> : (
            <ul className="max-h-80 overflow-y-auto">{items.map((n) => (
              <li key={n._id}><Link to={n.link || basePath} onClick={() => readOne(n)} className={`block rounded-lg px-2 py-2 text-sm hover:bg-sand/50 ${n.readAt ? 'text-ink/60' : 'font-medium'}`}>
                {n.title}{n.message && <span className="block text-xs font-normal text-ink/60">{n.message}</span>}</Link></li>))}</ul>)}
        </div>)}
    </div>
  )
}
