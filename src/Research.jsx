import { useEffect, useState } from 'react'
import { Plus, X, Play, SlidersHorizontal, ArrowUpRight, Search, ArrowDownUp, RefreshCw } from 'lucide-react'
import { StudyChart, Move, Spark, StarButton, Waiting } from './shared'
import { dateLabel, money, percent, request, symbolURL, volumeLabel } from './api'

function useResult(url) {
  const [result, set] = useState({})
  const [rev, again] = useState(0)
  useEffect(() => {
    if (!url) return
    let alive = true
    const timer = setTimeout(() => {
      request(url)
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

export function Comparison({ symbols, update, find }) {
  const [period, change] = useState(63)
  const url =
    symbols.length >= 2
      ? '/stocks/compare/?symbols=' + encodeURIComponent(symbols.join(',')) + '&period=' + period
      : null
  const { value, error, retry } = useResult(url)
  return (
    <div className="wrap page">
      <div className="eyebrow">RESEARCH / COMPARISON</div>
      <h1>Compare stocks</h1>
      <p className="intro">
        Compare up to four equities from the same starting date. Each line starts at 0%.
      </p>
      <section className="panel pad">
        <div className="row compare-actions">
          <div className="inline">
            {symbols.map((s, i) => (
              <button
                key={s}
                className="chip"
                disabled={symbols.length === 1}
                style={{ color: 'var(--line' + i + ')' }}
                onClick={() => update(symbols.filter((k) => s !== k))}
              >
                {s}
                <X size={15} />
              </button>
            ))}
            {symbols.length < 4 && (
              <button className="outline" onClick={find}>
                <Plus size={16} />
                Add stock
              </button>
            )}
          </div>
          <div className="tabs">
            {[
              ['1M', 22],
              ['3M', 63],
              ['6M', 126],
              ['1Y', 252],
            ].map(([k, n]) => (
              <button key={k} aria-pressed={n === period} onClick={() => change(n)}>
                {k}
              </button>
            ))}
          </div>
        </div>
        {!url ? (
          <div className="waiting">Add another stock to compare.</div>
        ) : !value ? (
          <Waiting error={error} retry={retry} label="Matching trading sessions" />
        ) : (
          <>
            <StudyChart key={url} dates={value.dates} lines={value.lines} />
            <div className="results-grid">
              {value.lines.map((l, i) => (
                <div key={l.symbol}>
                  <b style={{ color: 'var(--line' + i + ')' }}>{l.symbol}</b>
                  <strong>
                    <Move value={l.returns.at(-1)} />
                  </strong>
                  <small>Max drawdown {percent(l.drawdown)}</small>
                </div>
              ))}
            </div>
            <small>{value.dates.length} shared sessions · Closing price returns exclude dividends.</small>
          </>
        )}
      </section>
    </div>
  )
}

export function Backtest({ symbol, search }) {
  const [params, set] = useState('fast=10&slow=30&cost=10&capital=100000&sessions=126')
  const url = '/stocks/backtest/' + symbolURL(symbol) + '/?' + params
  const { value: v, error, retry } = useResult(url)
  return (
    <div className="wrap page">
      <div className="eyebrow">RESEARCH / STRATEGY LAB</div>
      <h1>Backtest a strategy</h1>
      <p className="intro">
        Hold shares while the fast moving average is above the slow one. Otherwise stay in cash. A signal at
        the close takes effect at the next open.
      </p>
      <div className="lab">
        <form
          className="panel pad"
          onSubmit={(e) => {
            e.preventDefault()
            const next = new URLSearchParams(new FormData(e.currentTarget)).toString()
            if (next === params) retry()
            else set(next)
          }}
        >
          <h2>
            <SlidersHorizontal size={18} />
            Parameters
          </h2>
          <button type="button" className="outline" onClick={search}>
            <Search size={16} />
            {symbol}
          </button>
          <label>
            Starting amount (₹)
            <input type="number" name="capital" defaultValue={100000} min={100} max={100000000} required />
          </label>
          <div className="pair">
            <label>
              Fast days
              <input type="number" name="fast" min={2} max={99} required defaultValue={10} />
            </label>
            <label>
              Slow days
              <input type="number" name="slow" min={5} max={200} required defaultValue={30} />
            </label>
          </div>
          <label>
            Cost per trade (basis points)
            <input name="cost" type="number" defaultValue={10} min={0} max={200} required />
          </label>
          <label>
            Test period
            <select name="sessions" defaultValue="126">
              <option value="63">3 months</option>
              <option value="126">6 months</option>
              <option value="252">1 year</option>
            </select>
          </label>
          <button className="primary" disabled={!v && !error}>
            Run backtest <Play size={15} />
          </button>
        </form>
        <div className="panel pad">
          {!v ? (
            <Waiting error={error} retry={retry} label="Testing moving averages" />
          ) : (
            <>
              <div className="row">
                <h2>{symbol} · Equity curve</h2>
                <small>
                  {v.sessions} sessions · {v.source}
                </small>
              </div>
              <div className="results-grid">
                <div>
                  <small>Strategy</small>
                  <strong>
                    <Move value={v.returned} />
                  </strong>
                </div>
                <div>
                  <small>Buy & hold</small>
                  <strong>
                    <Move value={v.hold_return} />
                  </strong>
                </div>
                <div>
                  <small>Max drawdown</small>
                  <strong>{percent(v.drawdown)}</strong>
                </div>
                <div>
                  <small>Orders</small>
                  <strong>{v.trades.length}</strong>
                </div>
              </div>
              <StudyChart
                key={url}
                dates={v.curve.map((r) => r.day)}
                lines={[
                  { symbol: 'Strategy', returns: v.curve.map((r) => r.strategy) },
                  { symbol: 'Buy & hold', returns: v.curve.map((r) => r.hold) },
                ]}
                currency
              />
              <small>
                Initial ₹{v.capital.toLocaleString('en-IN')} · Fractional shares, specified cost on entry and
                exit. Open positions use the final close. No dividends, taxes or additional slippage.
              </small>
              <details>
                <summary>
                  Trade log · {v.trades.length} orders <Plus size={17} />
                </summary>
                {v.trades.length ? (
                  v.trades.map((t) => (
                    <div className="row ret" key={t.day}>
                      {dateLabel(t.day)}
                      <span>{t.side}</span>
                      <b>{money(t.price)}</b>
                    </div>
                  ))
                ) : (
                  <p>No trades in this period.</p>
                )}
              </details>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export function Markets({ stocks, market, pick, watch, saved, search }) {
  const [filter, choose] = useState('All')
  const [order, sort] = useState('name')
  const { items, quotes, errors } = market
  const names = stocks.filter(
    (s) =>
      filter === 'All' ||
      (filter === 'Gainers'
        ? quotes[s]?.change_percent > 0
        : filter === 'Losers'
          ? quotes[s]?.change_percent < 0
          : items[s]?.technicals.rsi != null && items[s].technicals.rsi < 40),
  )
  const val = (s) => (order === 'rsi' ? items[s]?.technicals.rsi : quotes[s]?.[order])
  if (order !== 'name') names.sort((a, b) => (val(b) ?? -Infinity) - (val(a) ?? -Infinity))
  const ready = stocks.filter((s) => items[s] && !errors[s])
  const reached = ready.filter((s) => quotes[s]?.change_percent > 0).length
  const down = ready.filter((s) => quotes[s]?.change_percent < 0).length
  return (
    <div className="wrap page">
      <div className="eyebrow">{saved ? 'YOUR RESEARCH' : 'NSE / EQUITY SCREENER'}</div>
      <div className="row title-row">
        <h1>{saved ? 'Watchlist' : 'Market explorer'}</h1>
        <button className="primary" onClick={search}>
          <Search size={17} />
          Find a stock
        </button>
      </div>
      <p className="intro">
        {saved
          ? 'Stars save equities ' +
            (watch.user ? 'to your account.' : 'in this browser. Sign in for an account watchlist.')
          : 'Filter a selected basket of NSE stocks. Search the full directory to open any other instrument.'}
      </p>
      {stocks.length > 0 && (
        <div className="inline breadth">
          <b>
            {ready.length}/{stocks.length} loaded
          </b>
          <span className="positive">{reached} up</span>
          <span className="negative">{down} down</span>
          <span>{ready.length - reached - down} flat</span>
        </div>
      )}
      <section className="panel market-list">
        <div className="row filters">
          <div className="tabs">
            {['All', 'Gainers', 'Losers', 'RSI < 40'].map((n) => (
              <button key={n} onClick={() => choose(n)} aria-pressed={filter === n}>
                {n}
              </button>
            ))}
          </div>
          <div className="inline">
            <ArrowDownUp size={15} />
            <select aria-label="Sort stocks" value={order} onChange={(e) => sort(e.target.value)}>
              <option value="name">Default order</option>
              <option value="change_percent">Day change ↓</option>
              <option value="volume">Volume ↓</option>
              <option value="rsi">RSI ↓</option>
              <option value="price">Price ↓</option>
            </select>
            <button className="icon" aria-label="Refresh prices" onClick={market.retry}>
              <RefreshCw size={16} />
            </button>
          </div>
        </div>
        {!names.length ? (
          <div className="waiting">
            {!stocks.length ? 'Use the star on a stock to save it here.' : 'No stocks match this filter yet.'}
          </div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Price</th>
                  <th>Change</th>
                  <th>21D return</th>
                  <th>RSI 14</th>
                  <th>Trend</th>
                  <th>Volume</th>
                  <th>Save</th>
                </tr>
              </thead>
              <tbody>
                {names.map((s) => {
                  const d = items[s],
                    q = quotes[s]
                  return (
                    <tr key={s}>
                      <td>
                        <button onClick={() => pick(s)}>
                          <span>
                            {s}
                            <small>{d?.name || 'NSE'}</small>
                          </span>
                          <ArrowUpRight size={14} />
                        </button>
                      </td>
                      {errors[s] ? (
                        <td colSpan={6}>
                          <button className="link" onClick={market.retry}>
                            Retry price
                          </button>
                        </td>
                      ) : d ? (
                        <>
                          <td>
                            {money(q.price)}
                            <small>
                              {q.state} · {dateLabel(q.as_of, false)}
                            </small>
                          </td>
                          <td>
                            <Move value={q.change_percent} />
                          </td>
                          <td>
                            <Move value={d.technicals.returns['21']} />
                          </td>
                          <td>{d.technicals.rsi ?? '—'}</td>
                          <td>
                            <Spark bars={d.bars} />
                          </td>
                          <td>{volumeLabel(q.volume)}</td>
                        </>
                      ) : (
                        <td colSpan={6}>
                          <span className="skeleton" />
                        </td>
                      )}
                      <td>
                        <StarButton symbol={s} watch={watch} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
