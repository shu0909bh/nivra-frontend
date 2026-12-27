import { createElement, useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  Activity,
  Compass,
  ChartCandlestick,
  GitCompareArrows,
  FlaskConical,
  Plus,
  Search,
  Pause,
  Play,
  ChartSpline,
} from 'lucide-react'
import { Spark, Move } from './shared'
import { money, dateLabel } from './api'

const tools = [
  [
    ChartCandlestick,
    'Read the chart',
    'Switch from daily closes to intraday candles. Pin your own price levels and track volume.',
    'terminal',
  ],
  [
    GitCompareArrows,
    'Compare stocks',
    'Put up to four companies on the same scale and see how each performed over matching sessions.',
    'compare',
  ],
  [
    FlaskConical,
    'Test a strategy',
    'Change moving averages and trading costs. See how the result compares with buying and holding.',
    'backtest',
  ],
]
const faqs = [
  [
    'How fresh are these prices?',
    'Check the source and timestamp on the terminal. With an Upstox token, Nivra requests quotes every eight seconds while the tab is visible. A daily close always refers to a completed session.',
  ],
  [
    'How does Nivra estimate a future price?',
    'Ridge regression learns from recent returns and volatility. It estimates the closing price after 1, 5 or 20 trading sessions. Each horizon is tested against 60 past outcomes and an unchanged-price baseline.',
  ],
  [
    'Can I rely on a forecast to make a trade?',
    'A forecast is a research estimate. It can miss earnings announcements, news and sudden moves. Review the historical error before drawing conclusions. Nivra does not place orders.',
  ],
  [
    'What gets saved?',
    'Your local PostgreSQL database holds the NSE directory, daily bars, forecast results, accounts, watchlists and alerts. Guest favourites and chart drawings stay in this browser.',
  ],
]

export function Home({ stocks, market, pick, go, search, guide, visitor = false, children }) {
  const stage = useRef(null)
  const [paused, pause] = useState(() => localStorage.getItem('nivra-pause') === 'yes')
  const rows = visitor ? [] : stocks.slice(0, 5)
  const q = rows.map((symbol) => market.quotes[symbol]).find(Boolean)
  useEffect(() => {
    const root = stage.current
    const media = window.matchMedia('(prefers-reduced-motion: no-preference) and (pointer:fine)')
    let raf
    const move = (e) => {
      if (paused || !media.matches) return
      const r = root.getBoundingClientRect()
      const x = e.clientX - r.x,
        y = e.clientY - r.y
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        root.style.setProperty('--drift', (x / r.width - 0.5) * -14 + 'px')
        root.style.setProperty('--rise', (y / r.height - 0.5) * -10 + 'px')
      })
    }
    root.addEventListener('pointermove', move)
    return () => {
      cancelAnimationFrame(raf)
      root.removeEventListener('pointermove', move)
    }
  }, [paused])
  return (
    <div className={'landing ' + (paused ? 'paused' : '')}>
      <section className="hero" ref={stage}>
        <div className="landscape" />
        <div className="sweep" />
        <div className="wrap hero-inner">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="gold-rule" /> NSE EQUITY RESEARCH
            </div>
            <h1>
              Indian stocks,
              <br />
              <em>in sharper focus.</em>
            </h1>
            <p>
              {visitor
                ? 'Explore Indian equities, test a strategy and see how machine learning forecasts compare with actual closing prices.'
                : 'Read the charts, compare companies and test machine learning forecasts against real market history.'}
            </p>
            <div className="actions">
              <button className="primary" onClick={() => go(visitor ? 'signup' : 'terminal')}>
                {visitor ? 'Get started' : 'Open terminal'} <ArrowUpRight size={19} />
              </button>
              {visitor ? (
                <button className="glass-button" onClick={search}>
                  <Search size={18} /> Find a stock
                </button>
              ) : (
                <button className="glass-button" onClick={search}>
                  <Search size={18} />
                  Find a stock <kbd>Ctrl K</kbd>
                </button>
              )}
            </div>
          </div>
          <div className="hero-foot">
            <a
              href="#pulse"
              onClick={(e) => {
                e.preventDefault()
                document.getElementById('pulse').scrollIntoView({
                  behavior:
                    paused || matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
                })
              }}
            >
              <ArrowDown size={16} /> Scroll to explore
            </a>
            <button
              className="animation-switch"
              aria-label={paused ? 'Enable motion' : 'Pause motion'}
              title={paused ? 'Enable motion' : 'Pause motion'}
              onClick={() => {
                localStorage.setItem('nivra-pause', paused ? 'no' : 'yes')
                pause(!paused)
              }}
            >
              {paused ? <Play size={15} /> : <Pause size={15} />}
            </button>
          </div>
        </div>
      </section>
      {visitor ? (
        children
      ) : (
        <section className="pulse" id="pulse">
          <div className="wrap">
            <div className="row pulse-heading">
              <div className="inline">
                <h2>Market pulse</h2>
                {q && (
                  <span className={'feed ' + q.state}>
                    <i />
                    {q.state === 'close'
                      ? 'Daily close'
                      : q.state === 'live'
                        ? 'Live quotes'
                        : q.state === 'cached'
                          ? 'Cached prices'
                          : 'Delayed'}{' '}
                    · {dateLabel(q.as_of, false)}
                  </span>
                )}
              </div>
              <button className="link" onClick={() => go('markets')}>
                View markets <ArrowRight size={16} />
              </button>
            </div>
            <div className="quotes">
              {rows.map((symbol) => {
                const quote = market.quotes[symbol],
                  data = market.items[symbol]
                return (
                  <button key={symbol} className="stock-tile" onClick={() => pick(symbol)}>
                    <span className="row">
                      <b>{symbol}</b>
                      <ArrowUpRight size={15} />
                    </span>
                    {market.errors[symbol] ? (
                      <small>Price unavailable</small>
                    ) : quote && data ? (
                      <span className="row price-row">
                        <span>
                          <strong>{money(quote.price)}</strong>
                          <Move value={quote.change_percent} />
                        </span>
                        <Spark bars={data.bars} />
                      </span>
                    ) : (
                      <span className="skeleton" />
                    )}
                    {quote && q && (quote.as_of !== q.as_of || quote.state !== q.state) && (
                      <small>
                        {quote.state} · {dateLabel(quote.as_of, false)}
                      </small>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </section>
      )}
      <section className="wrap explore" id="research-tools">
        <div className="eyebrow">
          <Compass size={17} /> RESEARCH TOOLS
        </div>
        <h2>
          From a question to <em>a test.</em>
        </h2>
        <div className="tool-row">
          {(visitor
            ? [
                [
                  ChartCandlestick,
                  'Read the chart',
                  'Explore full-screen candlesticks, moving averages and price levels in rupees.',
                  'terminal',
                ],
                [
                  ChartSpline,
                  'Evaluate a forecast',
                  'Estimate the next 1, 5 or 20 sessions. Compare the error with an unchanged closing price.',
                  'forecasts',
                ],
                [
                  FlaskConical,
                  'Test a strategy',
                  'Set moving averages and fees. Compare a strategy with buying and holding the same shares.',
                  'backtest',
                ],
              ]
            : tools
          ).map(([Icon, title, copy, target], i) => (
            <button key={title} onClick={() => go(target)} className="tool">
              <span className="row">
                {createElement(Icon, { size: 26, strokeWidth: 1.5 })}
                <span>0{i + 1}</span>
              </span>
              <strong>{title}</strong>
              <span>{copy}</span>
              <ArrowUpRight size={21} />
            </button>
          ))}
        </div>
      </section>
      <section className="wrap faq" id="about-model">
        <div>
          <div className="eyebrow">
            <Activity size={16} /> METHODOLOGY
          </div>
          <h2>
            Behind the <em>numbers.</em>
          </h2>
          <button className="link" onClick={guide}>
            <ChartSpline size={17} />
            Explore the model
            <ArrowRight size={16} />
          </button>
        </div>
        <div>
          {(visitor
            ? [
                [
                  'Where do the prices come from?',
                  'The public collection contains historical daily prices through 31 August 2026. Forecasts start at that historical close. Members can also analyse a recent file privately.',
                ],
                faqs[1],
                faqs[2],
                [
                  'What do I need to join?',
                  'Choose Get started and set a username, email and password. No broker account or file is required. Personal watchlists and alerts are saved to your account.',
                ],
              ]
            : faqs
          ).map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus size={18} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  )
}
