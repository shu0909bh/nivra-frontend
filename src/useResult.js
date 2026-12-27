import { useState, useEffect } from 'react'
import { request } from './api'
export function useResult(url) {
  const [result, set] = useState({})
  const [rev, again] = useState(0)
  useEffect(() => {
    if (!url) return
    let alive = true
    const timer = setTimeout(() => {
      request(url, { auth: url.startsWith('/auth/admin/') || undefined })
        .then((value) => {
          if (alive) set({ url, value })
        })
        .catch((e) => {
          if (alive) set({ url, error: e.message })
        })
    }, 100)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [url, rev])
  return {
    ...(result.url === url ? result : {}),
    retry: () => {
      set({})
      again((v) => v + 1)
    },
  }
}
