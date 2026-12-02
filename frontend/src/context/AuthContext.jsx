import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import client, { refresh, setAccessToken, setAuthLostHandler } from '../api/client'

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setAuthLostHandler(() => setUser(null))
    // Restore the session from the httpOnly refresh cookie.
    refresh().then((d) => setUser(d.user)).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const start = useCallback((r) => { setAccessToken(r.data.accessToken); setUser(r.data.user); return r.data.user }, [])

  const value = useMemo(() => ({
    user, loading, setUser,
    login: async (body) => start(await client.post('/auth/login', body)),
    register: async (body) => start(await client.post('/auth/register', body)),
    logout: async () => { await client.post('/auth/logout').catch(() => {}); setAccessToken(null); setUser(null) },
    can: (perm) => !!user && (user.role.permissions.includes('*') || user.role.permissions.includes(perm)),
  }), [user, loading, start])

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

// Where each role lands after login.
export const homeFor = (user) => ({
  super_admin: '/admin', admin: '/admin', tourist: '/dashboard', agency: '/agency', hotel_owner: '/hotel',
}[user.role.name] || '/')
