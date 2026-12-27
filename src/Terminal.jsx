import { useEffect, useState } from 'react'
import {
  BellPlus,
  ChartCandlestick,
  ChartLine,
  ChevronDown,
  Download,
  Maximize2,
  Minimize2,
  Minus,
  RotateCcw,
  ScanLine,
  Trash2,
  GitCompareArrows,
} from 'lucide-react'
import { dateLabel, money, percent, request, symbolURL, volumeLabel } from './api'
import { StarButton, Waiting, Move, Status } from './shared'
import { PriceChart } from './PriceChart'

import { Modal } from './Controls'

function ChartPanel({ item, quote, userId }) {
  const [exportError, reportExportError] = useState('')
  async function exportHistory() {
    reportExportError('')
    try {
      const blob = item.historical
        ? new Blob(
            [
              [
                'Date,Open,High,Low,Close,Volume',
                ...item.bars.map((b) => [b.day, b.open, b.high, b.low, b.close, b.volume].join(',')),
              ].join('\n'),
            ],
            { type: 'text/csv' },
          )
        : await request('/stocks/csv/' + symbolURL(item.symbol) + '/')
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = item.symbol + '-daily.csv'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    } catch (e) {
      reportExportError(e.message)
    }
  }
  const [period, range] = useState(63)
  const [minutes, interval] = useState(5)
  const [candle, style] = useState(true)
  const [full, expand] = useState(false)
  const [averages, show] = useState([20])
  const [draw, pen] = useState(false)
  const [session, update] = useState(null)
  const [revision, retry] = useState(0)
  const storage = 'nivra-lines-' + (userId || 'guest') + '-' + item.symbol
  const [levels, save] = useState(() => JSON.parse(localStorage.getItem(storage) || '[]'))
  const intra = period === 1
  const current = session?.minutes === minutes ? session : null
  const bars = intra ? current?.bars : item.bars
  function add(n) {
    const next = n === null ? [] : [...new Set([...levels, n])].slice(-12)
    save(next)
    localStorage.setItem(storage, JSON.stringify(next))
    pen(false)
  }
  useEffect(() => {
    if (!intra) return
    let active = true,
      timer
    const load = async () => {
      if (document.hidden) {
        timer = setTimeout(load, 20000)
        return
      }
      try {
        const res = await request('/stocks/minutes/' + symbolURL(item.symbol) + '/?minutes=' + minutes)
        if (active) update(res)
      } catch (e) {
        if (active) update({ minutes, error: e.message })
      }
      if (active) timer = setTimeout(load, 30000)
    }
    load()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [item.symbol, intra, minutes, revision])
  useEffect(() => {
    if (!full) return
    const exit = (e) => {
      if (e.key === 'Escape') expand(false)
    }
    document.addEventListener('keydown', exit)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', exit)
      document.body.style.overflow = ''
    }
  }, [full])
  return (
    <section className={'panel chart-panel ' + (full ? 'full' : '')}>
      {full && (
        <div className="row">
          <h2>
            {item.symbol} · {money(quote.price)}
          </h2>
          <Status quote={quote} />
        </div>
      )}
      <div className="row chart-tools">
        <div className="tabs">
          {[
            ['1D', 1],
            ['1M', 22],
            ['3M', 63],
            ['6M', 126],
            ['1Y', 252],
          ]
            .filter(([, n]) => !item.historical || n !== 1)
            .map(([title, n]) => (
              <button key={title} aria-pressed={n === period} onClick={() => range(n)}>
                {title}
              </button>
            ))}
        </div>
        <div className="inline">
          <button
            className="icon"
            onClick={() => style(false)}
            title="Line"
            aria-label="Line chart"
            aria-pressed={!candle}
          >
            <ChartLine size={18} />
          </button>
          <button
            className="icon"
            onClick={() => style(true)}
            title="Candles"
            aria-label="Candlestick chart"
            aria-pressed={candle}
          >
            <ChartCandlestick size={18} />
          </button>
          <button
            className="icon"
            onClick={() => expand(!full)}
            title="Fullscreen"
            aria-label={full ? 'Exit fullscreen' : 'Fullscreen'}
          >
            {full ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
        </div>
      </div>
      <div className="workbench">
        <div className="side-tools">
          <button
            title="Crosshair"
            aria-label="Crosshair"
            className="icon"
            aria-pressed={!draw}
            onClick={() => pen(false)}
          >
            <ScanLine size={18} />
          </button>
          <button
            title="Draw horizontal level"
            aria-label="Draw horizontal level"
            className="icon"
            aria-pressed={draw}
            onClick={() => pen(!draw)}
          >
            <Minus size={19} />
          </button>
          <button
            title="Undo level"
            aria-label="Undo level"
            disabled={!levels.length}
            className="icon"
            onClick={() => {
              const n = levels.slice(0, -1)
              save(n)
              localStorage.setItem(storage, JSON.stringify(n))
            }}
          >
            <RotateCcw size={17} />
          </button>
          <button
            title="Clear levels"
            aria-label="Clear levels"
            disabled={!levels.length}
            className="icon"
            onClick={() => add(null)}
          >
            <Trash2 size={17} />
          </button>
        </div>
        <div className="plot-space">
          <div className="study-controls">
            {intra && (
              <select
                aria-label="Candle interval"
                value={minutes}
                onChange={(e) => interval(Number(e.target.value))}
              >
                {[1, 5, 15].map((n) => (
                  <option key={n} value={n}>
                    {n} min
                  </option>
                ))}
              </select>
            )}
            {[20, 50].map((n) => (
              <button
                key={n}
                className="overlay"
                aria-pressed={averages.includes(n)}
                onClick={() =>
                  show((prev) => (prev.includes(n) ? prev.filter((v) => v !== n) : [...prev, n]))
                }
              >
                <span style={{ background: n === 20 ? 'var(--line1)' : 'var(--line2)' }} />
                SMA {n}
              </button>
            ))}
            {draw && <small className="gold">Tap chart to mark price</small>}
          </div>
          {bars ? (
            <PriceChart
              key={period + '-' + minutes}
              {...{ bars, period, intra, levels, averages, full, draw }}
              candles={candle}
              mark={add}
            />
          ) : (
            <Waiting
              error={current?.error}
              retry={() => {
                update(null)
                retry((n) => n + 1)
              }}
              label="Getting intraday bars"
            />
          )}
        </div>
      </div>
      <div className="row chart-caption">
        <small>
          {intra
            ? current?.date
              ? 'Upstox · ' + dateLabel(current.date) + ' · IST'
              : 'Intraday · IST'
            : item.history_source + ' · Daily candles through ' + dateLabel(bars.at(-1).day)}
        </small>
        <button className="link" onClick={exportHistory}>
          <Download size={14} /> Daily CSV
        </button>
        {exportError && <small role="alert">{exportError}</small>}
      </div>
    </section>
  )
}

export function Terminal({ market, symbol, watch, search, alert, go }) {
  const data = market.items[symbol],
    q = market.quotes[symbol]
  const error = market.errors[symbol]
  const stats = data?.technicals
  const [info, learn] = useState(false)
  const metrics = stats && [
    ['RSI · 14', stats.rsi ?? '—'],
    ['MACD', stats.macd ?? '—'],
    ['Signal · 9', stats.signal ?? '—'],
    ['20-day SMA', money(stats.sma20)],
    ['50-day SMA', money(stats.sma50)],
    ['Volatility · 20D', stats.volatility == null ? '—' : stats.volatility + '%'],
    ['Period low', money(stats.low)],
    ['Period high', money(stats.high)],
    ['Max drawdown', percent(stats.drawdown)],
  ]
  return (
    <div className="wrap page terminal">
      <div className="row title-row">
        <div>
          <div className="eyebrow">NSE · EQUITY</div>
          <div className="inline">
            <button className="choose" onClick={search}>
              {symbol}
              <ChevronDown size={21} />
            </button>
            <StarButton symbol={symbol} watch={watch} />
          </div>
          <small>{data?.name}</small>
        </div>
        <div className="inline">
          <button className="outline" onClick={() => go('forecasts')}>
            ML forecast
          </button>
          <button className="outline" onClick={() => go('compare')}>
            <GitCompareArrows size={16} />
            Compare
          </button>
          <button className="primary" onClick={alert}>
            <BellPlus size={16} />
            Set alert
          </button>
        </div>
      </div>
      {!data || error ? (
        <Waiting error={error} retry={market.retry} />
      ) : (
        <>
          <div className="quote-top">
            <div>
              <div className="inline">
                <strong>{money(q.price)}</strong>
                <Move value={q.change_percent} arrow />
              </div>
              <Status quote={q} />
            </div>
            <div className="key-values">
              {[
                ['Open', q.open],
                ['High', q.high],
                ['Low', q.low],
                ['Prev. close', q.prev_close],
                ['Volume', null],
              ].map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <b>{k === 'Volume' ? volumeLabel(q.volume) : money(v)}</b>
                </div>
              ))}
            </div>
          </div>
          {(q.feed_unavailable || data.stale) && (
            <p className="notice">
              {market.notice ||
                data.notice ||
                'The latest feed is unavailable. Check the source and timestamp.'}
            </p>
          )}
          <div>
            <ChartPanel key={symbol} userId={watch.user?.id} item={data} quote={q} />
          </div>
          <div className="panels lower">
            <div className="panel pad">
              <div className="row">
                <h2>Technical indicators</h2>
                <button className="link" onClick={() => learn(true)}>
                  Definitions
                </button>
              </div>
              <div className="technical">
                {metrics.map(([label, v]) => (
                  <div key={label}>
                    <small>{label}</small>
                    <b>{v}</b>
                  </div>
                ))}
              </div>
              <small>Based on daily closes. Range and drawdown cover {stats.sessions} sessions.</small>
            </div>
            <div className="panel pad">
              <h2>Price returns</h2>
              {[
                [5, '1 week'],
                [21, '1 month'],
                [63, '3 months'],
                [126, '6 months'],
                [252, '1 year'],
              ].map(([k, v]) => (
                <div className="row ret" key={k}>
                  <span>{v}</span>
                  <Move value={stats.returns[k]} />
                </div>
              ))}
            </div>
          </div>
        </>
      )}
      {info && (
        <Modal title="Technical indicators" close={() => learn(false)}>
          <p>
            RSI measures recent gains relative to losses on a 0–100 scale. Nivra uses 14 sessions with Wilder
            smoothing.
          </p>
          <p>
            SMA is the average of the past 20 or 50 closing prices. On intraday charts, the windows count
            candles instead of days.
          </p>
          <p>
            MACD measures the difference between 12- and 26-session exponential averages. The signal line is
            its 9-session exponential average.
          </p>
          <p>
            Volatility annualises the standard deviation of 20 daily log returns using 252 sessions. Drawdown
            measures the largest fall from a prior closing peak.
          </p>
        </Modal>
      )}
    </div>
  )
}
