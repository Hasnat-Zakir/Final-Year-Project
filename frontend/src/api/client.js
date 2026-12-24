import axios from 'axios'

// Empty in development (Vite proxies /api to the backend). Set VITE_API_URL=https://your-backend.example.com when the
// frontend and backend are hosted on different domains.
export const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
// Where Socket.IO connects. Vercel cannot proxy WebSockets, so with the Vercel proxy setup this is the backend address while
// VITE_API_URL stays empty. Defaults to VITE_API_URL.
export const SOCKET_ORIGIN = (import.meta.env.VITE_SOCKET_URL || API_ORIGIN).replace(/\/+$/, '')
const client = axios.create({ baseURL: API_ORIGIN + '/api/v1', withCredentials: true })

// Pictures are saved as "/uploads/..."; on a separate backend domain they must point at that backend.
const UPLOADS = /(^|["'(=\s])\/uploads\//g
const absolutize = (v) => {
  if (!API_ORIGIN) return v
  if (typeof v === 'string') return v.includes('/uploads/') ? v.replace(UPLOADS, (_, p) => p + API_ORIGIN + '/uploads/') : v
  if (Array.isArray(v)) return v.map(absolutize)
  if (v && typeof v === 'object' && v.constructor === Object) { const o = {}; for (const k in v) o[k] = absolutize(v[k]); return o }
  return v
}

let accessToken = null
let onAuthLost = () => {}
export const setAccessToken = (t) => { accessToken = t }
export const getAccessToken = () => accessToken
export const setAuthLostHandler = (fn) => { onAuthLost = fn }

client.interceptors.request.use((cfg) => {
  if (accessToken) cfg.headers.Authorization = `Bearer ${accessToken}`
  return cfg
})

// One shared refresh call so parallel 401s don't rotate the cookie twice.
let refreshing = null
const refresh = () => {
  refreshing ??= axios.post(API_ORIGIN + '/api/v1/auth/refresh', null, { withCredentials: true })
    .then((r) => { accessToken = r.data.data.accessToken; return r.data.data })
    .finally(() => { refreshing = null })
  return refreshing
}
export { refresh }

client.interceptors.response.use(
  (res) => absolutize(res.data),
  async (err) => {
    const cfg = err.config
    const isAuthCall = cfg?.url?.startsWith('/auth/')
    if (err.response?.status === 401 && cfg && !cfg._retried && !isAuthCall && accessToken) {
      cfg._retried = true
      try { await refresh(); return client(cfg) } catch { accessToken = null; onAuthLost() }
    }
    const e = new Error(err.response?.data?.message || err.message || 'Network error')
    e.details = err.response?.data?.details
    return Promise.reject(e)
  },
)

export default client
