import { useState, useEffect, useRef } from 'react'
import { Bell, Trash2, RefreshCw } from 'lucide-react'
import { dateLabel, money, request } from './api'

export function Alerts({ owner, symbol, quote, visible, search, archive, login, notify, go }) {
  const [list, save] = useState([])
  const latest = useRef([])
  const [busy, setBusy] = useState(false)
  const [error, fail] = useState('')
  const [status, report] = useState('')
  const lock = useRef(false)
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  async function modify(suffix, method = 'POST', body = {}) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    fail('')
    try {
      const data = await request('/stocks/alerts/' + suffix, { auth: true, method, body })
      if (active.current) {
        latest.current = data.alerts
        save(data.alerts)
        if (suffix === 'check/')
          report(
            data.skipped.length
              ? 'Waiting for prices on ' + data.skipped.join(', ')
              : 'Checked at ' + new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST',
          )
      }
      return data.alerts
    } catch (err) {
      if (active.current) fail(err.message)
    } finally {
      lock.current = false
      if (active.current) setBusy(false)
    }
  }
  useEffect(() => {
    if (!owner) return
    let alive = true,
      timer
    const check = async () => {
      if (!document.hidden && !lock.current) {
        lock.current = true
        try {
          const data = await request('/stocks/alerts/check/', { auth: true, body: {} })
          if (!alive) return
          const prior = latest.current
          fail('')
          latest.current = data.alerts
          save(data.alerts)
          report(
            data.skipped.length
              ? 'Waiting for prices on ' + data.skipped.join(', ')
              : 'Checked at ' + new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST',
          )
          const triggered = data.alerts.filter(
            (a) => a.triggered_at && prior.some((b) => b.id === a.id && !b.triggered_at),
          )
          if (triggered.length)
            notify(
              'Price alert reached · ' +
                triggered.map((t) => t.instrument_id + ' ' + money(t.observed_price)).join(', '),
            )
        } catch (err) {
          if (alive) fail(err.message)
        } finally {
          lock.current = false
        }
      }
      if (alive) timer = setTimeout(check, 60000)
    }
    timer = setTimeout(check, 350)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [owner, notify])
  if (!visible) return null
  return (
    <div className="wrap page alerts-page">
      <div className="eyebrow">YOUR WATCH</div>
      <div className="row title-row">
        <h1>Price alerts</h1>
        <button className="outline" onClick={search}>
          Change stock
        </button>
      </div>
      <section className="panel pad lower">
        {!owner ? (
          <>
            <p>
              Sign in to save price thresholds to your account. Nivra checks them while this page is open.
            </p>
            <button className="primary" onClick={login}>
              Sign in
            </button>
          </>
        ) : (
          <>
            <p>
              {archive
                ? 'Test thresholds against the closing price in the historical archive. These checks do not monitor live prices.'
                : 'Checks run once a minute while this tab is visible. A matching quote or daily close triggers an in-app alert once.'}
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                const form = e.currentTarget
                const data = await modify('', 'POST', { ...Object.fromEntries(new FormData(form)), symbol })
                if (data) report('Saved. Choose Check now to evaluate your alerts.')
              }}
            >
              <div className="row">
                <b>{symbol}</b>
                <span>{money(quote?.price)}</span>
              </div>
              <div className="pair">
                <label>
                  Condition
                  <select name="comparison">
                    <option value="above">At or above</option>
                    <option value="below">At or below</option>
                  </select>
                </label>
                <label>
                  Price (₹)
                  <input
                    name="threshold"
                    key={symbol}
                    step="0.01"
                    type="number"
                    required
                    min="0.01"
                    max="999999999.99"
                    defaultValue={quote?.price}
                  />
                </label>
              </div>
              <button className="primary" disabled={busy}>
                <Bell size={17} />
                Create alert
              </button>
            </form>
            <div className="row alert-heading">
              <b>Saved · {list.length}</b>
              <button className="link" disabled={busy} onClick={() => modify('check/')}>
                <RefreshCw size={15} />
                Check now
              </button>
            </div>
            {error ? (
              <p className="negative" role="alert">
                {error}
              </p>
            ) : (
              <small role="status">{status}</small>
            )}
            {list.map((a) => (
              <div key={a.id} className="row alert-item">
                <div>
                  <button className="link" onClick={() => go(a.instrument_id)}>
                    {a.instrument_id} {a.comparison === 'above' ? '≥' : '≤'} {money(Number(a.threshold))}
                  </button>
                  <small>
                    {a.triggered_at
                      ? (archive ? 'Matched · ' : 'Reached · ') +
                        money(a.observed_price) +
                        ' · ' +
                        dateLabel(a.observed_date)
                      : archive
                        ? 'Historical check'
                        : 'Monitoring'}
                  </small>
                </div>
                <button
                  className="icon"
                  disabled={busy}
                  aria-label={'Delete alert ' + a.instrument_id}
                  onClick={() => modify(a.id + '/', 'DELETE')}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </>
        )}
      </section>
    </div>
  )
}
