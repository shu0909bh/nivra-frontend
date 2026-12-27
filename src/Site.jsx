import { useState, useRef, useEffect, useMemo } from 'react'
import {
  ArrowUpRight,
  ChartCandlestick,
  ChevronRight,
  FileUp,
  LockKeyhole,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import { Brand, Move, StudyChart } from './shared'
import { Account } from './Controls'
import { Home } from './Home'
import { ModelGuide } from './Forecast'
import { PriceChart } from './PriceChart'
import { money, request, dateLabel } from './api'
import { forecast, parseHistory, simulate } from './csvResearch'
import App from './App'
import './site.css'

const intro = 'Date,Open,High,Low,Close,Volume\r\n'
function scrollToPart(id) {
  document
    .getElementById(id)
    ?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
    })
}
function CsvLab({ dataset, guide }) {
  const { bars, full, total, name, symbol } = dataset
  const [period, change] = useState(126)
  const [candle, style] = useState(full)
  const [horizon, setHorizon] = useState(5)
  const [params, settings] = useState({ amount: 100000, fast: 10, slow: 30, fee: 10 })
  const [problem, flag] = useState('')
  const prediction = useMemo(() => forecast(bars, horizon), [bars, horizon])
  const result = useMemo(() => simulate(bars, params), [bars, params])
  const latest = bars.at(-1)
  const subset = bars.slice(-period)
  function run(e) {
    e.preventDefault()
    const values = Object.fromEntries([...new FormData(e.currentTarget)].map(([key, v]) => [key, Number(v)]))
    if (values.slow <= values.fast) {
      flag('Use a slow average longer than the fast average.')
      return
    }
    if (values.slow + 10 > bars.length) {
      flag('For this file the slow average can use up to ' + (bars.length - 10) + ' days.')
      return
    }
    settings(values)
    flag('')
  }
  return (
    <>
      <div className="csv-head row">
        <div>
          <small>
            INR · {bars.length < total ? 'Latest ' : ''}
            {bars.length} sessions
          </small>
          <h2>{symbol || name.replace(/\.csv$/i, '')}</h2>
        </div>
        <div>
          <strong>{money(latest.close)}</strong>{' '}
          <Move value={(latest.close / bars.at(-2).close - 1) * 100} arrow />
          <br />
          <small>Close · {dateLabel(latest.day)}</small>
        </div>
      </div>
      <div className="csv-grid">
        <section className="panel pad csv-chart">
          <div className="row">
            <div className="tabs">
              {[
                [22, '1M'],
                [63, '3M'],
                [126, '6M'],
                [500, 'All'],
              ].map(([n, title]) => (
                <button key={n} aria-pressed={period === n} onClick={() => change(n)}>
                  {title}
                </button>
              ))}
            </div>
            {full && (
              <button
                className="icon"
                aria-label="Candlesticks"
                aria-pressed={candle}
                onClick={() => style(!candle)}
              >
                <ChartCandlestick size={21} />
              </button>
            )}
          </div>
          {full && latest.volume != null ? (
            <PriceChart bars={bars} period={period} candles={candle} averages={[20]} levels={[]} />
          ) : full && candle ? (
            <PriceChart bars={bars} period={period} candles averages={[20]} levels={[]} />
          ) : (
            <StudyChart
              dates={subset.map((b) => b.day)}
              currency
              lines={[{ symbol: 'Close', returns: subset.map((b) => b.close) }]}
            />
          )}
          <small>
            {dateLabel(subset[0].day)} – {dateLabel(latest.day)} · {full ? 'OHLC prices' : 'Closing prices'}
          </small>
        </section>
        <section className="panel pad csv-model">
          <h3>ML forecast</h3>
          <div className="tabs">
            {[1, 5, 20].map((n) => (
              <button key={n} onClick={() => setHorizon(n)} aria-pressed={horizon === n}>
                {n} {n === 1 ? 'day' : 'days'}
              </button>
            ))}
          </div>
          {prediction ? (
            <>
              <small>
                Estimated close after {horizon} trading {horizon === 1 ? 'session' : 'sessions'}
              </small>
              <div className="csv-value">{money(prediction.target)}</div>
              <Move value={prediction.change} arrow />
              <div className="row ret">
                <span>Model error</span>
                <b>{prediction.mape.toFixed(2)}%</b>
              </div>
              <div className="row ret">
                <span>Unchanged price error</span>
                <b>{prediction.baseline.toFixed(2)}%</b>
              </div>
              <small>
                60 historical tests.{' '}
                {prediction.mape >= prediction.baseline
                  ? 'The model did not improve on the baseline.'
                  : 'Lower error is better. Future results may vary.'}
              </small>
            </>
          ) : (
            <p>
              {bars.length < 200
                ? 'Include at least 200 completed daily closes to calculate a forecast.'
                : 'The model could not estimate a price from this series.'}
            </p>
          )}
          <button className="link" onClick={guide}>
            How it works <ChevronRight size={15} />
          </button>
        </section>
      </div>
      <section className="panel pad csv-test" id="csv-backtest">
        <h3>Backtest a moving average strategy</h3>
        {bars.length < 15 || !bars[0].open ? (
          <p>Include Open and Close prices for at least 15 sessions to test a strategy.</p>
        ) : (
          <>
            <p>
              Enter at the next open when the fast average exceeds the slow average. Otherwise exit to cash.
            </p>
            <form onSubmit={run}>
              {[
                [100000, 'amount', 'Capital (₹)', 100, 100000000],
                [Math.min(10, bars.length - 11), 'fast', 'Fast average', 2, 99],
                [Math.min(30, bars.length - 10), 'slow', 'Slow average', 5, 200],
                [10, 'fee', 'Cost per trade (bps)', 0, 200],
              ].map(([v, k, title, min, max]) => (
                <label key={k}>
                  {title}
                  <input type="number" name={k} defaultValue={v} min={min} max={max} required />
                </label>
              ))}
              <button className="primary">Run backtest</button>
            </form>
            {problem && (
              <p className="negative" role="alert">
                {problem}
              </p>
            )}
            {result && !problem && (
              <>
                <div className="csv-summary">
                  <span>
                    Strategy <Move value={result.active} />
                  </span>
                  <span>
                    Buy &amp; hold <Move value={result.passive} />
                  </span>
                  <span>{result.orders} orders</span>
                </div>
                <StudyChart
                  currency
                  dates={result.rows.map((r) => r.day)}
                  lines={[
                    { symbol: 'Strategy', returns: result.rows.map((r) => r.active) },
                    { symbol: 'Buy & hold', returns: result.rows.map((r) => r.passive) },
                  ]}
                />
                <small>
                  {result.rows.length} sessions · Fractional shares, costs on each fill and open positions
                  marked at the last close. Excludes taxes and dividends.
                </small>
              </>
            )}
          </>
        )}
      </section>
    </>
  )
}

function CsvSection({ guide }) {
  const [data, set] = useState(null)
  const [error, fail] = useState('')
  const file = useRef(null)
  const [pending, busy] = useState(false)
  const [over, highlight] = useState(false)
  async function read(f) {
    if (!f || pending) return
    busy(true)
    fail('')
    try {
      if (f.size > 3000000 || !f.name.toLowerCase().endsWith('.csv'))
        throw Error('Choose a .csv file smaller than 3 MB.')
      const rows = parseHistory(await f.text())
      set({ ...rows, name: f.name })
      scrollToPart('pulse')
    } catch (e) {
      fail(e.message)
    } finally {
      busy(false)
      file.current.value = ''
    }
  }
  return (
    <section id="pulse" className="pulse csv-work">
      <div className="wrap">
        <div className="row csv-intro">
          <div className="eyebrow">
            <ShieldCheck size={17} /> IN-BROWSER ANALYSIS
          </div>
          <small>Your file stays on this device</small>
        </div>
        <input
          type="file"
          accept=".csv,text/csv"
          hidden
          ref={file}
          onChange={(e) => read(e.target.files?.[0])}
        />
        {!data ? (
          <div
            className={'csv-drop ' + (over ? 'drag-over' : '')}
            onDragOver={(e) => {
              e.preventDefault()
              highlight(true)
            }}
            onDragLeave={() => highlight(false)}
            onDrop={(e) => {
              e.preventDefault()
              highlight(false)
              read(e.dataTransfer.files[0])
            }}
          >
            <div className="csv-emblem">
              <UploadCloud size={31} strokeWidth={1.5} />
            </div>
            <div className="csv-hint">
              <h2>Bring your own price history</h2>
              <p>Drop a daily CSV for one Indian stock. Include Date and Close in INR.</p>
              <small>Optional columns include Open, High, Low and Volume.</small>
            </div>
            <button className="primary" disabled={pending} onClick={() => file.current.click()}>
              <FileUp size={17} />
              {pending ? 'Reading…' : 'Choose CSV'}
            </button>
          </div>
        ) : (
          <div className="row csv-actions">
            <button className="link" onClick={() => file.current.click()}>
              <FileUp size={16} />
              Change file
            </button>
            <button
              className="link"
              onClick={() => {
                set(null)
                fail('')
              }}
            >
              <Trash2 size={16} />
              Clear file
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className="negative">
            {error}
          </p>
        )}
        {data ? (
          <CsvLab key={data.name + data.total + data.bars[0].day} dataset={data} guide={guide} />
        ) : (
          <div className="row csv-notes">
            <small>YYYY-MM-DD or DD-MM-YYYY · 3 MB maximum · Latest 500 sessions</small>
            <a
              download="Nivra-columns.csv"
              href={'data:text/csv;charset=utf-8,' + encodeURIComponent(intro)}
              className="link"
            >
              Download CSV headers
            </a>
          </div>
        )}
      </div>
    </section>
  )
}

export function Site() {
  const [modal, show] = useState('')
  const [owner, signIn] = useState(null)
  const [status, server] = useState(null)
  const close = () => show('')
  const guide = () => show('guide')
  const login = () => {
    server(null)
    show('login')
  }
  useEffect(() => {
    if (modal !== 'login') return
    let active = true
    request('/health/')
      .then((data) => {
        if (active) server(data)
      })
      .catch(() => {
        if (active) server({ ok: false })
      })
    return () => {
      active = false
    }
  }, [modal])
  const jump = (key) => {
    if (key === 'guide') guide()
    else if (key === 'backtest' && document.getElementById('csv-backtest')) scrollToPart('csv-backtest')
    else scrollToPart('pulse')
  }
  if (owner)
    return (
      <App
        owner={owner}
        onExit={() => {
          location.hash = ''
          location.reload()
        }}
      />
    )
  return (
    <>
      <a className="skip" href="#pulse">
        Skip to CSV analysis
      </a>
      <header className="over">
        <div className="wrap topbar">
          <button className="brand" aria-label="Nivra home" onClick={() => window.scrollTo({ top: 0 })}>
            <Brand />
          </button>
          <nav aria-label="Main">
            <button aria-current="page" onClick={() => window.scrollTo({ top: 0 })}>
              Home
            </button>
            <button onClick={() => jump('csv')}>CSV analysis</button>
            <button onClick={() => scrollToPart('research-tools')}>Research tools</button>
            <button onClick={() => scrollToPart('about-model')}>Methodology</button>
          </nav>
          <button className="sign-btn" onClick={login}>
            <LockKeyhole size={15} />
            Owner sign in
            <ArrowUpRight size={15} />
          </button>
        </div>
      </header>
      <main>
        <Home visitor go={jump} guide={guide}>
          <CsvSection guide={guide} />
        </Home>
      </main>
      <footer>
        <div className="wrap row">
          <Brand />
          <small>For research only. Forecasts can be wrong. No orders are placed.</small>
          <button className="link" onClick={guide}>
            Model guide
          </button>
        </div>
      </footer>
      {modal === 'login' && (
        <Account
          hosted
          setup={status?.owner_setup}
          checking={!status}
          offline={status?.ok === false}
          signIn={(u) => {
            location.hash = 'terminal/RELIANCE'
            signIn(u)
            window.scrollTo({ top: 0 })
          }}
          close={close}
        />
      )}
      {modal === 'guide' && <ModelGuide close={close} />}
    </>
  )
}
