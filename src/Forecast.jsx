import { useState, useEffect } from 'react'
import { BrainCircuit, CircleHelp, MoveRight, RefreshCw } from 'lucide-react'
import { request, money, percent, symbolURL, dateLabel } from './api'
import { Modal } from './Controls'

export function ModelGuide({ close }) {
  return (
    <Modal title="How the model works" close={close}>
      <p>
        Nivra estimates a closing price 1, 5 or 20 trading sessions after the last completed daily candle. The
        live price is shown separately.
      </p>
      <h3>What the model learns</h3>
      <p>
        Ridge regression uses recent price changes and volatility to estimate returns. The model needs at
        least 200 daily closes and uses up to 500.
      </p>
      <h3>How to read the error</h3>
      <p>
        Each of the last 60 tests trains only on information available at the time. The average absolute
        percentage error (MAPE) tells you how far the estimates were from actual closes. Lower is better.
      </p>
      <p>
        The baseline assumes the price stays at its last close. Similar or higher model error means the model
        showed little or no improvement in these tests. Longer forecasts overlap.
      </p>
      <h3>Limitations</h3>
      <p>
        News, earnings and sudden events can change prices. Results depend on the feed and corporate actions.
        Historical performance cannot guarantee future prices. For research only.
      </p>
    </Modal>
  )
}

function Wave() {
  return (
    <svg viewBox="0 0 360 170" preserveAspectRatio="none" aria-hidden="true" className="wave">
      {Array.from({ length: 23 }, (_, i) => (
        <path
          key={i}
          fill="none"
          stroke="currentColor"
          strokeWidth=".8"
          d={
            'M -10 ' +
            (130 + i * 3) +
            ' C 80 ' +
            (185 - i * 7) +
            ' 158 ' +
            (65 + i * 5) +
            ' 240 ' +
            (104 + i * 2) +
            ' S 330 ' +
            (24 + i * 5) +
            ' 389 ' +
            (16 + i * 6)
          }
        />
      ))}
    </svg>
  )
}

export function Forecast({ item, horizon, setHorizon, guide }) {
  const [state, update] = useState({})
  const [attempt, retry] = useState(0)
  const id = [item?.symbol, item?.bars.at(-1).day, horizon, attempt].join(':')
  const result = state.id === id ? state.value : null
  const error = state.id === id ? state.error : null
  useEffect(() => {
    if (!item || item.stale) return
    let cancelled = false
    request('/predict/' + symbolURL(item.symbol) + '/?horizon=' + horizon)
      .then((value) => {
        if (!cancelled) update({ id, value })
      })
      .catch((e) => {
        if (!cancelled) update({ id, error: e.message })
      })
    return () => {
      cancelled = true
    }
  }, [item, id, horizon])
  const m = result?.metrics
  const unavailable = item?.stale ? 'Waiting for fresh closing prices.' : error
  return (
    <aside className="forecast card">
      <div className="estimate">
        <Wave />
        <div className="row">
          <h2>
            <BrainCircuit size={21} /> ML forecast
          </h2>
          <button className="plain" aria-label="About forecasts" onClick={guide}>
            <CircleHelp size={18} />
          </button>
        </div>
        <div className="horizons">
          {[1, 5, 20].map((n) => (
            <button key={n} onClick={() => setHorizon(n)} aria-pressed={horizon === n}>
              {n} {n === 1 ? 'session' : 'sessions'}
            </button>
          ))}
        </div>
        <div className="estimate-text">Estimated closing price</div>
        <div className="target" aria-live="polite">
          {money(result?.target)}
        </div>
        {result ? (
          <div className="delta">
            <strong>{percent(result.change_percent)}</strong> vs {dateLabel(result.as_of, false)} close
          </div>
        ) : (
          <span className="delta">
            {unavailable ? 'Estimate unavailable' : item ? 'Evaluating model…' : 'Waiting for daily prices'}
          </span>
        )}
      </div>
      <div className="performance">
        {unavailable ? (
          <div role="status">
            <p>{unavailable}</p>
            {!item?.stale && (
              <button className="text-btn" onClick={() => retry((n) => n + 1)}>
                <RefreshCw size={15} /> Retry
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="row">
              <h3>Model performance</h3>
              <small>{m ? m.tests + ' tests' : 'Walk-forward'}</small>
            </div>
            <div className="row metric">
              <span>Model error</span>
              <b>{m ? m.mape.toFixed(2) + '%' : '—'}</b>
            </div>
            <div className="row metric">
              <span>Unchanged price error</span>
              <b>{m ? m.baseline_mape.toFixed(2) + '%' : '—'}</b>
            </div>
            <p>
              {m && m.mape >= m.baseline_mape
                ? 'The model did not beat the baseline in this test.'
                : 'Average percentage error. Lower is better.'}
            </p>
          </>
        )}
        <button className="model-link" onClick={guide}>
          How the model works <MoveRight size={17} />
        </button>
      </div>
    </aside>
  )
}
