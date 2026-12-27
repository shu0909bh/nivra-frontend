import { useState, createElement } from 'react'
import {
  ArrowUpRight,
  ArrowUpDown,
  ChevronRight,
  Sun,
  Moon,
  TrendingUp,
  TrendingDown,
  Search,
  Star,
  ChartCandlestick,
  BrainCircuit,
  FlaskConical,
  ArrowRight,
  ShieldCheck,
  Users,
  RefreshCw,
} from 'lucide-react'
import { money, dateLabel, request, symbolURL } from './api'
import { Move, Spark, StarButton, Status, StudyChart, Waiting } from './shared'
import { Forecast } from './Forecast'
import { useResult } from './useResult'
import { Modal } from './Controls'

export function Theme() {
  const [mode, select] = useState(document.documentElement.dataset.theme || 'dark')
  const next = mode === 'dark' ? 'light' : 'dark'
  return (
    <button
      className="icon"
      aria-label={'Switch to ' + next + ' mode'}
      title={'Switch to ' + next + ' mode'}
      onClick={() => {
        document.documentElement.dataset.theme = next
        localStorage.setItem('nivra-theme', next)
        select(next)
      }}
    >
      {mode === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  )
}

function QuoteList({ rows, pick }) {
  return (
    <div className="rank-list">
      {rows.map((q) => (
        <button key={q.symbol} onClick={() => pick(q.symbol)}>
          <span>
            <b>{q.symbol}</b>
            <small>{q.name}</small>
          </span>
          {q.trend?.length > 1 ? <Spark bars={q.trend.map((close) => ({ close }))} /> : <span />}
          <span>
            <b>{money(q.price)}</b>
            <Move value={q.change_percent} />
          </span>
        </button>
      ))}
    </div>
  )
}
export function Movers({ rows, pick, limit = 10 }) {
  const sorted = [...rows].sort((a, b) => b.change_percent - a.change_percent)
  const up = sorted.filter((q) => q.change_percent > 0)
  const down = sorted.filter((q) => q.change_percent < 0).reverse()
  const flat = sorted.length - up.length - down.length
  return (
    <>
      <div className="breadth-bar">
        <div className="row">
          <b className="positive">{up.length} advancing</b>
          <small>{flat} flat</small>
          <b className="negative">{down.length} declining</b>
        </div>
        <div className="strip" aria-hidden="true">
          <i style={{ flex: up.length }} />
          <span style={{ flex: flat }} />
          <b style={{ flex: down.length }} />
        </div>
      </div>
      <div className="rank-pair">
        {[
          [up, 'Top gainers', TrendingUp, 'positive'],
          [down, 'Top losers', TrendingDown, 'negative'],
        ].map(([group, label, Icon, tone]) => (
          <section className="panel pad" key={label}>
            <h2>
              {createElement(Icon, { size: 21, className: tone })}
              {label}
            </h2>
            {group.length ? (
              <QuoteList rows={group.slice(0, limit)} pick={pick} />
            ) : (
              <p className="intro">No matches for this session.</p>
            )}
          </section>
        ))}
      </div>
    </>
  )
}

export function Dashboard({ watch, market, rows, symbol, pick, go, search, archive }) {
  const data = market.items[symbol],
    q = market.quotes[symbol]
  const [days, period] = useState(63)
  const pinned = watch.list.map((s) => rows.find((row) => row.symbol === s)).filter(Boolean)
  const stats = rows.filter((r) => r.symbol !== symbol).slice(0, 4)
  const latest = data?.bars.slice(-days)
  return (
    <div className="wrap page dash">
      <div className="eyebrow">YOUR WORKSPACE</div>
      <div className="row title-row">
        <h1>
          {watch.user ? (
            <>
              Welcome, <em>{watch.user.username}</em>
            </>
          ) : (
            'Research dashboard'
          )}
        </h1>
        <button className="primary" onClick={search}>
          <Search size={16} /> Find a stock
        </button>
      </div>
      <div className="mini-rack">
        {stats.map((r) => (
          <button className="panel" key={r.symbol} onClick={() => go('dashboard', r.symbol)}>
            <div className="row">
              <b>{r.symbol}</b>
              <ArrowUpRight size={16} />
            </div>
            <strong>{money(r.price)}</strong>
            <div className="row">
              <Move value={r.change_percent} />
              {r.trend?.length > 1 && <Spark bars={r.trend.map((close) => ({ close }))} />}
            </div>
          </button>
        ))}
      </div>
      <div className="desk-grid">
        <section className="panel pad focus-stock">
          <div className="row title-row">
            <div className="inline">
              <button className="ticker-title" onClick={search}>
                {symbol} <ArrowUpDown size={16} />
              </button>
              <StarButton symbol={symbol} watch={watch} />
            </div>
            <div className="tabs">
              {[
                [22, '1M'],
                [63, '3M'],
                [126, '6M'],
                [252, '1Y'],
              ].map(([n, label]) => (
                <button key={n} aria-pressed={days === n} onClick={() => period(n)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          {!data || market.errors[symbol] ? (
            <Waiting error={market.errors[symbol]} retry={market.retry} />
          ) : (
            <>
              <div className="inline dash-price">
                <strong>{money(q.price)}</strong>
                <Move value={q.change_percent} arrow />
              </div>
              <Status quote={q} />
              <StudyChart
                currency
                key={symbol + days}
                dates={latest.map((b) => b.day)}
                lines={[{ symbol: 'Close', returns: latest.map((b) => b.close) }]}
              />
              <div className="row title-row">
                <button className="link" onClick={() => pick(symbol)}>
                  <ChartCandlestick size={16} />
                  Open chart
                </button>
                <button className="link" onClick={() => go('forecasts')}>
                  View ML forecast <ArrowRight size={16} />
                </button>
              </div>
            </>
          )}
        </section>
        <section className="panel pad">
          <div className="row">
            <h2>{watch.list.length ? 'Watchlist' : 'Explore stocks'}</h2>
            <button aria-label="Open watchlist" className="icon" onClick={() => go('watchlist')}>
              <ChevronRight size={20} />
            </button>
          </div>
          <QuoteList rows={(watch.list.length ? pinned : rows).slice(0, 5)} pick={pick} />
          {!watch.list.length && <small>Use the star on a stock to save it here.</small>}
          {watch.list.length > 0 && (
            <button className="link" onClick={() => go('watchlist')}>
              <Star size={15} /> All saved stocks ({watch.list.length})
            </button>
          )}
        </section>
      </div>
      <div className="jump-row">
        {[
          [BrainCircuit, 'ML forecasts', 'forecasts'],
          [TrendingUp, 'Top movers', 'movers'],
          [FlaskConical, 'Backtesting', 'backtest'],
        ].map(([Icon, label, path]) => (
          <button className="panel" key={path} onClick={() => go(path)}>
            {createElement(Icon, { size: 21 })}
            {label}
            <ArrowUpRight size={17} />
          </button>
        ))}
      </div>
      <small>
        {archive
          ? 'This workspace uses historical prices. Use Import CSV to study a different period.'
          : 'Private quotes show the last available trade or close. Check each symbol’s timestamp.'}
      </small>
    </div>
  )
}

export function ForecastPage({ market, symbol, search, guide, go, accuracy, archive }) {
  const [horizon, select] = useState(5)
  const data = market.items[symbol]
  const {
    value: v,
    error,
    retry,
  } = useResult('/stocks/accuracy/' + symbolURL(symbol) + '/?horizon=' + horizon)
  return (
    <div className="wrap page">
      <div className="eyebrow">QUANTITATIVE RESEARCH</div>
      <div className="row title-row">
        <h1>{accuracy ? 'Prediction accuracy' : 'ML forecasts'}</h1>
        <button className="outline" onClick={search}>
          <Search size={16} />
          {symbol}
        </button>
      </div>
      <p className="intro">
        {accuracy
          ? 'Each test uses only prices available at its start. These are historical simulations, not previously issued calls.'
          : archive
            ? 'Historical exercise. Each estimate starts at the final close in the archive, not today’s price.'
            : 'Estimate the price after the selected number of trading sessions. Compare model error with the unchanged price.'}
      </p>
      {accuracy && (
        <div className="tabs horizon-select">
          {[1, 5, 20].map((n) => (
            <button key={n} aria-pressed={horizon === n} onClick={() => select(n)}>
              {n} {n === 1 ? 'session' : 'sessions'}
            </button>
          ))}
        </div>
      )}
      <div className={accuracy ? '' : 'model-grid'}>
        {!accuracy &&
          (data && !market.errors[symbol] ? (
            <Forecast item={data} horizon={horizon} setHorizon={select} guide={guide} />
          ) : (
            <Waiting error={market.errors[symbol]} retry={market.retry} />
          ))}
        <div className="panel pad validation">
          <div className="row title-row">
            <h2>{symbol} · Forecast vs actual</h2>
            <button className="link" onClick={guide}>
              Model guide
            </button>
          </div>
          {!v ? (
            <Waiting label="Evaluating predictions" error={error} retry={retry} />
          ) : (
            <>
              <div className="results-grid">
                <div>
                  <small>Tests</small>
                  <strong>{v.rows.length}</strong>
                </div>
                <div>
                  <small>Model error</small>
                  <strong>{v.mape.toFixed(2)}%</strong>
                </div>
                <div>
                  <small>Baseline error</small>
                  <strong>{v.baseline_mape.toFixed(2)}%</strong>
                </div>
              </div>
              <StudyChart
                currency
                key={symbol + horizon}
                dates={v.rows.map((r) => r.end)}
                lines={[
                  { symbol: 'Forecast', returns: v.rows.map((r) => r.forecast) },
                  { symbol: 'Actual', returns: v.rows.map((r) => r.actual) },
                ]}
              />
              <small>
                Mean absolute percentage error · Lower is better. The baseline uses the close on the forecast
                date.
              </small>
            </>
          )}
          <div>
            <button className="link" onClick={() => go(accuracy ? 'forecasts' : 'accuracy')}>
              {accuracy ? 'Open forecasts' : 'Review all 60 tests'} <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
      {accuracy && v && (
        <section className="panel lower">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {[
                    'Forecast from',
                    'Target date',
                    'Start close',
                    'Predicted',
                    'Actual',
                    'Model error',
                    'Baseline error',
                  ].map((s) => (
                    <th key={s}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...v.rows].reverse().map((r) => (
                  <tr key={r.end}>
                    <td>{dateLabel(r.start)}</td>
                    <td>{dateLabel(r.end)}</td>
                    <td>{money(r.close)}</td>
                    <td>{money(r.forecast)}</td>
                    <td>{money(r.actual)}</td>
                    <td className={r.error < r.baseline ? 'positive' : ''}>{r.error.toFixed(2)}%</td>
                    <td>{r.baseline.toFixed(2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}

export function Admin({ health, check }) {
  const [query, change] = useState({ term: '', start: 0 })
  const {
    value: v,
    error,
    retry,
  } = useResult('/auth/admin/?q=' + encodeURIComponent(query.term) + '&start=' + query.start)
  const [editing, set] = useState(null)
  const [busy, work] = useState(false)
  const [failure, fail] = useState('')
  async function apply() {
    work(true)
    try {
      await request('/auth/admin/', {
        method: 'PATCH',
        body: { id: editing.id, active: !editing.is_active },
        auth: true,
      })
      set(null)
      retry()
    } catch (e) {
      fail(e.message)
    } finally {
      work(false)
    }
  }
  return (
    <div className="wrap page">
      <div className="eyebrow">
        <ShieldCheck size={16} />
        OWNER ONLY
      </div>
      <div className="row title-row">
        <h1>Admin panel</h1>
        <button className="outline" onClick={check}>
          Data connections
        </button>
      </div>
      <p className="intro">
        Manage member access. Suspending a member keeps their watchlist and alerts in PostgreSQL.
      </p>
      <div className="mini-rack">
        {[
          ['Members', v?.accounts],
          ['Active', v?.active],
          ['Member alerts', v?.alerts],
          ['NSE directory', health?.instruments],
        ].map(([k, n]) => (
          <div className="panel" key={k}>
            <small>{k}</small>
            <strong>{n ?? '—'}</strong>
          </div>
        ))}
      </div>
      <div className="panel pad">
        <div className="row title-row">
          <h2>
            <Users size={18} />
            Member directory
          </h2>
          <button className="icon" aria-label="Refresh accounts" onClick={retry}>
            <RefreshCw size={17} />
          </button>
        </div>
        <input
          className="member-search"
          placeholder="Search username or email"
          aria-label="Search members"
          value={query.term}
          maxLength={128}
          onChange={(e) => change({ term: e.target.value, start: 0 })}
        />
        {!v ? (
          <Waiting label="Loading accounts" error={error} retry={retry} />
        ) : !v.total ? (
          <p>No matching member accounts.</p>
        ) : (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Joined</th>
                    <th>Status</th>
                    <th>Access</th>
                  </tr>
                </thead>
                <tbody>
                  {v.results.map((u) => (
                    <tr key={u.id}>
                      <td>{u.username}</td>
                      <td>{u.email}</td>
                      <td>{dateLabel(u.date_joined)}</td>
                      <td>{u.is_active ? 'Active' : 'Suspended'}</td>
                      <td>
                        <button
                          className="link"
                          onClick={() => {
                            set(u)
                            fail('')
                          }}
                        >
                          {u.is_active ? 'Suspend' : 'Restore'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pager">
              <button disabled={!query.start} onClick={() => change({ ...query, start: query.start - 20 })}>
                Previous
              </button>
              {query.start + 1}–{query.start + v.results.length} of {v.total}
              <button
                disabled={query.start + 20 >= v.total}
                onClick={() => change({ ...query, start: query.start + 20 })}
              >
                Next
              </button>
            </div>
          </>
        )}
      </div>
      {editing && (
        <Modal
          title={editing.is_active ? 'Suspend access?' : 'Restore access?'}
          close={() => {
            if (!busy) set(null)
          }}
        >
          <p>
            {editing.username}{' '}
            {editing.is_active
              ? 'will lose account access until restored.'
              : 'will be able to sign in again.'}
          </p>
          {failure && (
            <p className="negative" role="alert">
              {failure}
            </p>
          )}
          <div className="inline">
            <button disabled={busy} className="outline" onClick={() => set(null)}>
              Cancel
            </button>
            <button disabled={busy} className="primary" onClick={apply}>
              {editing.is_active ? 'Suspend member' : 'Restore member'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
