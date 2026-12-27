const configured = import.meta.env.PROD
  ? 'https://stock-backend-3-zlrc.onrender.com/api'
  : import.meta.env.VITE_API_URL?.trim() || '/api'
export const base = configured.replace(/\/+$/, '').replace(/\/api$/, '') + '/api'
if (import.meta.env.PROD && !base.startsWith('https://') && base !== '/api') {
  throw new Error('Set VITE_API_URL to your HTTPS backend.')
}

let archive = false
export function setArchive(enabled) {
  archive = enabled
}
let session = null
let renewing
export function setSession(next) {
  // Keep tokens in memory. Page reload ends the local browser session.
  session = next
}
async function refresh(old) {
  const next = await request('/token/refresh/', { body: { refresh: old.refresh } })
  if (session === old) session = next
}
export async function request(path, { body, method, auth, signal } = {}, retry = true) {
  if (archive) {
    path = path
      .replace(/^\/stocks\/(history|compare|backtest|accuracy)\//, '/research/$1/')
      .replace(/^\/predict\//, '/research/predict/')
  }
  const current = session
  auth ??=
    Boolean(current) && !path.startsWith('/auth/') && !path.startsWith('/token/') && path !== '/health/'
  const headers = { Accept: 'application/json' }
  if (body) headers['Content-Type'] = 'application/json'
  if (auth && current) headers.Authorization = 'Bearer ' + current.access
  let res
  try {
    res = await fetch(base + path, {
      method: method || (body ? 'POST' : 'GET'),
      headers,
      body: JSON.stringify(body),
      keepalive: path === '/auth/logout/',
      signal: signal || AbortSignal.timeout(105000),
    })
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new Error('Connection interrupted. Check the Django server and try again.')
  }
  if (res.status === 401 && auth && current && retry) {
    if (session === current) {
      renewing ??= refresh(current).finally(() => {
        renewing = null
      })
      try {
        await renewing
      } catch {
        throw new Error('Session expired. Sign in again.')
      }
    }
    return request(path, { body, method, auth, signal }, false)
  }
  if (res.ok && path.startsWith('/stocks/csv/')) return res.blob()
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) {
    const first = data && Object.values(data)[0]
    const error = new Error(
      data?.detail ||
        data?.error ||
        (Array.isArray(first) && first[0]) ||
        'Service unavailable. Check the API and retry.',
    )
    error.status = res.status
    throw error
  }
  return data
}
export function closeSession() {
  const old = session
  if (old) request('/auth/logout/', { auth: true, body: { refresh: old.refresh } }, false).catch(() => {})
  setSession(null)
}
export const symbolURL = encodeURIComponent
export const money = (n) =>
  n == null
    ? '—'
    : n.toLocaleString('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
export const percent = (n) => (n > 0 ? '+' : '') + n.toFixed(2) + '%'
export const dateLabel = (d, year = true) =>
  new Date(d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: year ? 'numeric' : undefined,
    timeZone: 'Asia/Kolkata',
  })
export const volumeLabel = (n) =>
  n == null
    ? '—'
    : n >= 1e7
      ? (n / 1e7).toFixed(2) + ' Cr'
      : n >= 1e5
        ? (n / 1e5).toFixed(2) + ' L'
        : n.toLocaleString('en-IN')
