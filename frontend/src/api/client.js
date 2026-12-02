import axios from 'axios'

const client = axios.create({ baseURL: '/api/v1', withCredentials: true })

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
  refreshing ??= axios.post('/api/v1/auth/refresh', null, { withCredentials: true })
    .then((r) => { accessToken = r.data.data.accessToken; return r.data.data })
    .finally(() => { refreshing = null })
  return refreshing
}
export { refresh }

client.interceptors.response.use(
  (res) => res.data,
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
