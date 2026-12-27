import { useState, useRef, useLayoutEffect, useId } from 'react'
import { ArrowDownRight, ArrowUpRight, RefreshCw, Star, CircleAlert, LoaderCircle } from 'lucide-react'
import { dateLabel, percent, money } from './api'

export function Brand() {
  return (
    <span className="wordmark">
      <img src="/mark.webp" alt="" />
      Nivra
    </span>
  )
}

export function Move({ value, arrow = false }) {
  if (value == null) return <span>—</span>
  return (
    <span className={'move ' + (value === 0 ? '' : value > 0 ? 'positive' : 'negative')}>
      {arrow && (value > 0 ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />)}
      {percent(value)}
    </span>
  )
}

export function Status({ quote }) {
  if (!quote) return null
  const labels = {
    archive: 'Historical close',
    live: 'Live',
    delayed: 'Delayed',
    close: 'Daily close',
    cached: 'Cached',
  }
  return (
    <span className={'feed ' + quote.state}>
      <i />
      {labels[quote.state]} · {quote.state === 'archive' ? '' : quote.source + ' · '}
      {dateLabel(quote.as_of)}
      {quote.timestamp
        ? ' · ' +
          new Date(quote.timestamp).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            timeZone: 'Asia/Kolkata',
          }) +
          ' IST'
        : ''}
    </span>
  )
}

export function Waiting({ error, retry, label = 'Loading prices' }) {
  return (
    <div className="waiting" role="status">
      {error ? (
        <>
          <CircleAlert size={22} />
          <p>{error}</p>
          {retry && (
            <button className="outline" onClick={retry}>
              <RefreshCw size={15} />
              Retry
            </button>
          )}
        </>
      ) : (
        <>
          <LoaderCircle className="spin" />
          {label}…
        </>
      )}
    </div>
  )
}

export function StarButton({ symbol, watch }) {
  const pinned = watch.list.includes(symbol)
  return (
    <button
      className={'icon ' + (pinned ? 'gold' : '')}
      aria-pressed={pinned}
      onClick={() => watch.toggle(symbol)}
      title={pinned ? 'Remove from watchlist' : 'Add to watchlist'}
      disabled={watch.busy}
      aria-label={(pinned ? 'Unsave ' : 'Save ') + symbol}
    >
      <Star size={18} fill={pinned ? 'currentColor' : 'none'} />
    </button>
  )
}

export function Spark({ bars }) {
  let values = bars.slice(-22).map((b) => b.close)
  const id = useId()
  const low = Math.min(...values),
    span = Math.max(...values) - low || 1
  const points = values
    .map(
      (v, i) =>
        (i === 0 ? 'M' : 'L') + (i * 110) / (values.length - 1) + ',' + (33 - (29 * (v - low)) / span),
    )
    .join(' ')
  return (
    <svg
      viewBox="0 0 110 38"
      aria-label="Recent daily closes"
      className={'spark ' + (values.at(-1) >= values[0] ? 'positive' : 'negative')}
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".25" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={points + ' L110,38 L0,38Z'} fill={'url(#' + id + ')'} />
      <path
        className="draw"
        pathLength="1"
        d={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function StudyChart({ dates, lines, currency = false }) {
  const ref = useRef(null)
  const [w, width] = useState(660)
  const [hover, point] = useState(null)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([e]) => width(e.contentRect.width))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  const flat = lines.flatMap((l) => l.returns),
    max = Math.max(...flat),
    min = Math.min(...flat)
  const n = dates.length - 1,
    margin = currency ? (w < 460 ? 65 : 88) : 55
  const x = (i) => margin + ((w - margin - 10) * i) / n
  const y = (v) => 15 + (208 * (max - v)) / (max - min || 1)
  const format = (v) => (currency ? money(v) : percent(v))
  const tick = (v) =>
    currency
      ? '₹' + v.toLocaleString('en-IN', { notation: 'compact', maximumFractionDigits: 2 })
      : v.toFixed(1) + '%'
  const inspect = (e) =>
    point(
      Math.min(
        n,
        Math.max(
          0,
          Math.round(
            (n * (e.clientX - ref.current.getBoundingClientRect().left - margin)) / (w - margin - 10),
          ),
        ),
      ),
    )
  const idx = Math.min(hover ?? n, n)
  return (
    <div
      ref={ref}
      className="study"
      tabIndex={0}
      onPointerMove={inspect}
      onPointerDown={inspect}
      onPointerLeave={() => point(null)}
      onBlur={() => point(null)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') point(Math.max(0, idx - 1))
        if (e.key === 'ArrowRight') point(Math.min(n, idx + 1))
        if (e.key === 'Escape') point(null)
      }}
      aria-label="Performance history. Use arrow keys to inspect dates."
    >
      <div className="legend">
        <span>{dateLabel(dates[idx])}</span>
        {lines.map((l, i) => (
          <span key={l.symbol} style={{ color: 'var(--line' + i + ')' }}>
            {l.symbol} {format(l.returns[idx])}
          </span>
        ))}
      </div>
      <svg width="100%" height="267">
        {[0, 1, 2, 3, 4].map((i) => {
          let val = max - ((max - min) * i) / 4
          return (
            <g key={i}>
              <line x1={margin} x2={w} y1={15 + 52 * i} y2={15 + 52 * i} className="gridline" />
              <text x="2" y={19 + 52 * i}>
                {tick(val)}
              </text>
            </g>
          )
        })}
        {lines.map((l, i) => (
          <path
            key={l.symbol}
            d={l.returns.map((v, j) => (j ? 'L' : 'M') + x(j) + ',' + y(v)).join(' ')}
            fill="none"
            stroke={'var(--line' + i + ')'}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        ))}
        {[0, Math.round(n / 2), n].map((j, i) => (
          <text textAnchor={['start', 'middle', 'end'][i]} key={i} x={x(j)} y="251">
            {dateLabel(dates[j], false)}
          </text>
        ))}
        {hover !== null && <line x1={x(idx)} x2={x(idx)} y1="12" y2="224" className="hair" />}
      </svg>
    </div>
  )
}
