import { useCallback, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { SOCKET_ORIGIN, getAccessToken, refresh } from '../../api/client'

// Joins a trip's protected realtime room. Returns live locations keyed by user, trip info, and a send() for sharing.
export default function useTripSocket(code) {
  const [state, setState] = useState({ status: 'connecting', error: null, trip: null, role: null })
  const [locations, setLocations] = useState({})
  const sock = useRef(null)

  useEffect(() => {
    let closed = false
    let retried = false
    const connect = async () => {
      const s = io(SOCKET_ORIGIN || undefined, { auth: { token: getAccessToken() }, transports: ['websocket'], reconnection: false })
      sock.current = s
      const rejoin = () => s.emit('trip:join', code, (res) => {
        if (closed) return
        if (!res.ok) return setState({ status: 'error', error: res.error, trip: null, role: null })
        setState({ status: 'live', error: null, trip: res.trip, role: res.role })
        setLocations(Object.fromEntries(res.locations.map((l) => [l.userId, l])))
      })
      s.on('connect', rejoin)
      // Access tokens are short-lived: on an auth failure refresh once, then reconnect with the new token.
      s.on('connect_error', async () => {
        if (closed) return
        if (!retried) { retried = true; try { await refresh(); s.close(); return connect() } catch { /* fall through */ } }
        setState((x) => ({ ...x, status: 'error', error: 'Could not connect to live tracking' }))
      })
      s.on('disconnect', () => !closed && setState((x) => ({ ...x, status: 'disconnected' })))
      s.on('location:update', (l) => setLocations((m) => ({ ...m, [l.userId]: l })))
      s.on('location:removed', ({ userId }) => setLocations((m) => { const n = { ...m }; delete n[userId]; return n }))
      s.on('trip:status', ({ status }) => setState((x) => ({ ...x, trip: x.trip && { ...x.trip, status } })))
    }
    connect()
    return () => { closed = true; sock.current?.emit('trip:leave', code); sock.current?.close() }
  }, [code])

  const send = useCallback((pos) => new Promise((resolve) => {
    if (!sock.current?.connected) return resolve({ ok: false, error: 'Not connected' })
    sock.current.emit('location:update', { tripId: code, ...pos }, resolve)
  }), [code])
  const stop = useCallback(() => sock.current?.emit('location:stop', code, () => {}), [code])

  return { ...state, locations, send, stop }
}
