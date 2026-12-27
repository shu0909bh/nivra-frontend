import { useState, useRef, useLayoutEffect, useId } from 'react'
import { dateLabel, money, volumeLabel } from './api'
import { Brand } from './shared'

function timeLabel(day) {
  return new Date(day).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  })
}

export function PriceChart({ bars, intra, period, candles, averages, full, levels, draw, mark }) {
  const box = useRef(null)
  const [size, resize] = useState([680, 330])
  const [cursor, hover] = useState(null)
  const id = useId()
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([e]) => resize([e.contentRect.width, e.contentRect.height]))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])
  const [width, h] = size
  const mobile = width < 500
  const count = intra ? bars.length : Math.min(bars.length, period)
  const data = bars.slice(-count)
  const top = 16,
    bottom = h - 87,
    right = width - 10,
    left = mobile ? 52 : 72
  const last = data.length - 1
  function moving(n) {
    let sum = 0
    return bars
      .map((d, i) => {
        sum += d.close
        if (i >= n) sum -= bars[i - n].close
        return i < n - 1 ? null : sum / n
      })
      .slice(-count)
  }
  const lines = averages.map((n) => ({ n, values: moving(n) }))
  const overlay = lines.flatMap((l) => l.values).filter((v) => v != null)
  const min = Math.min(...data.map((b) => (candles ? b.low : b.close)), ...overlay)
  const max = Math.max(...data.map((b) => (candles ? b.high : b.close)), ...overlay)
  const pad = (max - min) * 0.07 || min * 0.01
  const x = (i) => left + (i * (right - left)) / last
  const y = (v) => top + ((max + pad - v) / (max - min + pad * 2)) * (bottom - top)
  const path = (values) =>
    values
      .map((v, i) => (v == null ? '' : (!i || values[i - 1] == null ? 'M' : 'L') + x(i) + ',' + y(v)))
      .join(' ')
  const points = path(data.map((b) => b.close))
  const gap = Math.max(0.6, ((right - left) / count) * 0.66)
  const maxVolume = Math.max(...data.map((b) => b.volume ?? 0), 1)
  const index = Math.min(last, cursor?.i ?? last),
    current = data[index]
  const v = cursor?.v ?? current.close
  const focus = (e) => {
    const rect = box.current.getBoundingClientRect()
    let i = Math.min(last, Math.max(0, Math.round((last * (e.clientX - rect.x - left)) / (right - left))))
    let ratio = Math.min(1, Math.max(0, (e.clientY - rect.y - top) / (bottom - top)))
    let p = max + pad - (max - min + 2 * pad) * ratio
    hover({ i, v: p })
    return Math.round(p * 100) / 100
  }
  const key = (e) => {
    if (e.key === 'Escape') hover(null)
    if (e.key === 'Enter' && draw) mark(Number(v.toFixed(2)))
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    const i = Math.min(last, Math.max(0, index + (e.key === 'ArrowLeft' ? -1 : 1)))
    hover({ i, v: data[i].close })
  }
  const ticks = Math.min(count, mobile ? 3 : 6)
  return (
    <>
      <div className="bar-info" aria-live="off">
        <b>
          {dateLabel(current.day, false)} {intra && timeLabel(current.day) + ' IST'}
        </b>
        {['open', 'high', 'low', 'close'].map((k) => (
          <span key={k}>
            {k[0].toUpperCase()} <b>{current[k].toFixed(2)}</b>
          </span>
        ))}
        <span>
          Vol <b>{volumeLabel(current.volume)}</b>
        </span>
      </div>
      <div
        className={'price-chart ' + (full ? 'fill' : '')}
        ref={box}
        tabIndex={0}
        onKeyDown={key}
        aria-label="Price and volume chart. Use arrow keys to inspect sessions. Press Enter in level mode to save a level."
        onPointerLeave={() => hover(null)}
        onBlur={() => hover(null)}
        onPointerMove={focus}
        onPointerDown={focus}
        onClick={(e) => {
          if (draw) mark(focus(e))
        }}
      >
        <div className="watermark" aria-hidden="true">
          <Brand />
        </div>
        <svg width="100%" height="100%" role="img" aria-label="Prices in rupees and volume in shares">
          <defs>
            <linearGradient id={id} x2="0" y2="1">
              <stop stopColor="var(--gold)" stopOpacity=".22" />
              <stop offset="1" stopColor="var(--gold)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3, 4].map((i) => {
            const level = max + pad - ((max - min + 2 * pad) * i) / 4
            return (
              <g key={i}>
                <line className="gridline" x1={left} x2={right} y1={y(level)} y2={y(level)} />
                <text x="0" y={y(level) + 4}>
                  {level.toLocaleString('en-IN', { maximumFractionDigits: max - min < 7 ? 2 : 0 })}
                </text>
              </g>
            )
          })}
          {data.map((b, i) => {
            const colour = b.close >= b.open ? 'var(--up)' : 'var(--down)'
            const vol = (40 * (b.volume ?? 0)) / maxVolume
            return (
              <g key={b.day} fill={colour}>
                {candles && (
                  <>
                    <line x1={x(i)} x2={x(i)} y1={y(b.high)} y2={y(b.low)} stroke={colour} />
                    <rect
                      x={x(i) - gap / 2}
                      y={y(Math.max(b.open, b.close))}
                      width={gap}
                      height={Math.max(1, Math.abs(y(b.open) - y(b.close)))}
                    />
                  </>
                )}
                <rect x={x(i) - gap / 2} width={gap} y={h - 31 - vol} height={vol} opacity=".38" />
              </g>
            )
          })}
          {!candles && (
            <>
              <path
                d={points + ' L' + right + ',' + bottom + ' L' + left + ',' + bottom + 'Z'}
                fill={'url(#' + id + ')'}
              />
              <path d={points} fill="none" stroke="var(--gold)" strokeWidth="2" strokeLinejoin="round" />
            </>
          )}
          {lines.map((l) => (
            <path
              d={path(l.values)}
              key={l.n}
              fill="none"
              stroke={l.n === 20 ? 'var(--line1)' : 'var(--line2)'}
              strokeWidth="1.65"
            />
          ))}
          {levels
            .filter((n) => n >= min - pad && n <= max + pad)
            .map((n) => (
              <g key={n}>
                <line x1={left} x2={right} y1={y(n)} y2={y(n)} className="level" />
                <text x={right} y={y(n) - 5} textAnchor="end" className="gold-text">
                  {money(n)}
                </text>
              </g>
            ))}
          {Array.from({ length: ticks }, (_, i) => {
            const j = Math.round((last * i) / (ticks - 1))
            return (
              <text key={j} x={x(j)} y={h - 6} textAnchor={j === 0 ? 'start' : j === last ? 'end' : 'middle'}>
                {intra ? timeLabel(data[j].day) : dateLabel(data[j].day, false)}
              </text>
            )
          })}
          {cursor && (
            <g>
              <line className="hair" x1={x(index)} x2={x(index)} y1={top} y2={h - 27} />
              <line className="hair" x1={left} x2={right} y1={y(v)} y2={y(v)} />
              <circle
                cx={x(index)}
                cy={y(current.close)}
                r="4"
                fill="var(--gold)"
                stroke="#121315"
                strokeWidth="2"
              />
            </g>
          )}
        </svg>
        {cursor && (
          <div
            className="chart-tip"
            style={{
              left: index > last * 0.55 ? Math.max(0, x(index) - 156) : Math.min(width - 144, x(index) + 12),
              top: Math.min(h - 88, Math.max(0, y(v) - 60)),
            }}
          >
            {intra ? timeLabel(current.day) + ' IST' : dateLabel(current.day)}
            <strong>{money(current.close)}</strong>Cursor {money(v)}
          </div>
        )}
      </div>
    </>
  )
}
