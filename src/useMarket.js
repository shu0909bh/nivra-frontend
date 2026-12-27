import { useEffect, useState, useCallback } from 'react'
import { request, symbolURL } from './api'
const pending = new Map()
const recent = new Map()
function getSeries(symbol, force) {
  const cached = recent.get(symbol)
  if (!force && cached && cached.expiry > Date.now()) return Promise.resolve(cached.value)
  if (!pending.has(symbol))
    pending.set(
      symbol,
      request('/stocks/history/' + symbolURL(symbol) + '/')
        .then((value) => {
          if (recent.size >= 40) recent.delete(recent.keys().next().value)
          const ttl = value.poll ? 9000 : value.stale ? 30000 : 180000
          recent.set(symbol, { value, expiry: Date.now() + ttl })
          return value
        })
        .finally(() => pending.delete(symbol)),
    )
  return pending.get(symbol)
}
export function useMarket(symbol, pageSymbols, enabled = true) {
  const [items, save] = useState({})
  const [quotes, setQuotes] = useState({})
  const [errors, setErrors] = useState({})
  const [revision, reload] = useState(0)
  const keys = enabled ? [...new Set([symbol, ...pageSymbols])].join(',') : ''
  const poll = keys.split(',').some((name) => items[name]?.poll)
  const [notice, setNotice] = useState(null)
  // Expire old live badges even when the next request is slow or the tab was hidden.
  useEffect(() => {
    if (!poll) return
    function expire() {
      const now = Date.now()
      setQuotes((prev) => {
        const aged = Object.keys(prev).filter(
          (s) => prev[s].state === 'live' && now - Date.parse(prev[s].timestamp) > 45000,
        )
        if (!aged.length) return prev
        const next = { ...prev }
        for (const s of aged) next[s] = { ...prev[s], state: 'delayed' }
        return next
      })
    }
    const clock = setInterval(expire, 3000)
    document.addEventListener('visibilitychange', expire)
    return () => {
      clearInterval(clock)
      document.removeEventListener('visibilitychange', expire)
    }
  }, [poll])
  useEffect(() => {
    if (!keys) return
    let active = true
    const names = keys.split(',')
    const update = async (name, force) => {
      try {
        const row = await getSeries(name, force)
        if (!active) return
        save((prev) => ({ ...prev, [name]: row }))
        setQuotes((prev) => ({ ...prev, [name]: row.quote }))
        setErrors((prev) => ({ ...prev, [name]: null }))
      } catch (err) {
        if (active) setErrors((prev) => ({ ...prev, [name]: err.message }))
      }
    }
    let refreshing = false
    const refresh = async (force = false) => {
      if (document.hidden || refreshing) return
      refreshing = true
      // Keep server capacity for other users and prioritize the selected symbol.
      const queue = [...names]
      async function loadNext() {
        while (active && queue.length) await update(queue.shift(), force === true)
      }
      try {
        await Promise.all([loadNext(), loadNext()])
      } finally {
        refreshing = false
      }
    }
    refresh()
    const timer = setInterval(() => refresh(true), 300000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [keys, revision])
  useEffect(() => {
    if (!poll) return
    let active = true
    let timer
    async function tick() {
      if (!document.hidden) {
        try {
          const data = await request('/stocks/quotes/?symbols=' + symbolURL(keys))
          if (active) {
            setQuotes((prev) => ({ ...prev, ...data.quotes }))
            setNotice(data.notice)
          }
        } catch {
          if (active)
            setQuotes((prev) => {
              const next = { ...prev }
              for (const name of keys.split(',')) {
                if (next[name]) next[name] = { ...next[name], state: 'cached', feed_unavailable: true }
              }
              return next
            })
        }
      }
      if (active) timer = setTimeout(tick, 8000)
    }
    timer = setTimeout(tick, 8000)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [poll, keys])
  const retry = useCallback(() => {
    recent.clear()
    setErrors({})
    reload((n) => n + 1)
  }, [])
  return { items, quotes, errors, retry, notice }
}
