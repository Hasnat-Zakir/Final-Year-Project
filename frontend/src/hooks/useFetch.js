import { useCallback, useEffect, useState } from 'react'
import client from '../api/client'

// GET helper with loading/error state. Returns { data, meta, loading, error, reload }.
export default function useFetch(url, params) {
  const [state, setState] = useState({ data: null, meta: null, loading: true, error: null })
  const key = JSON.stringify(params || {})

  const load = useCallback(() => {
    if (!url) { setState({ data: null, meta: null, loading: false, error: null }); return undefined } // url=null: nothing to fetch
    let alive = true
    setState((s) => ({ ...s, loading: true, error: null }))
    client.get(url, { params: JSON.parse(key) })
      .then((r) => alive && setState({ data: r.data, meta: r.meta || null, loading: false, error: null }))
      .catch((e) => alive && setState({ data: null, meta: null, loading: false, error: e.message }))
    return () => { alive = false }
  }, [url, key])

  useEffect(() => load(), [load])
  return { ...state, reload: load }
}
