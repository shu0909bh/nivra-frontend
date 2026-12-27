import Papa from 'papaparse'

// Process one input series inside the browser. No network calls or persistence.
const mean = (v) => v.reduce((s, x) => s + x, 0) / v.length
const std = (v) => {
  const m = mean(v)
  return Math.sqrt(mean(v.map((x) => (x - m) ** 2)))
}
const clean = (x) =>
  String(x ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
const price = (raw) => {
  let value = String(raw ?? '')
    .trim()
    .replace(/^₹\s*/, '')
  if (!/^(?:\d+|\d{1,3}(?:,\d{2,3})*,\d{3})(?:\.\d+)?$/.test(value)) return NaN
  return Number(value.replaceAll(',', ''))
}
function tradingDay(raw) {
  const units = String(raw).trim().split(/[-/.]/)
  if (units.length !== 3) return null
  const [d, m, y] = units[0].length === 4 ? units.reverse() : units
  const month =
    Number(m) ||
    'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(m.toLowerCase().slice(0, 3)) + 1
  if (!/^\d{4}$/.test(y) || !/^\d{1,2}$/.test(d) || Number(y) < 1900 || !month) return null
  const iso = [y, String(month).padStart(2, '0'), d.padStart(2, '0')].join('-')
  const date = new Date(iso + 'T00:00:00Z')
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== iso || +date > Date.now() + 19800000)
    return null
  return iso
}

export function parseHistory(text) {
  if (text.length > 3000000 || text.split(/\r?\n/).length > 12002)
    throw Error('Choose a daily file under 3 MB and 12,000 rows.')
  const parsed = Papa.parse(text.trim(), { skipEmptyLines: 'greedy', delimitersToGuess: [',', ';', '\t'] })
  if (parsed.errors.length) throw Error('Check the column separators and quoted fields in this CSV.')
  const [header, ...rows] = parsed.data
  if (!header || rows.length < 2) throw Error('Choose a CSV with a header and at least two daily prices.')
  const fields = header.map(clean)
  const find = (...names) => fields.findIndex((k) => names.includes(k))
  const cols = {
    day: find('date', 'dateist', 'timestamp', 'tradingdate', 'tradedate', 'traddt', 'chtimestamp'),
    open: find('open', 'openprice', 'openinr', 'opnpric', 'chopeningprice'),
    high: find('high', 'highprice', 'highinr', 'hghpric', 'chtradehighprice'),
    low: find('low', 'lowprice', 'lowinr', 'lwpric', 'chtradelowprice'),
    close: find('close', 'closeprice', 'closeinr', 'clspric', 'chclosingprice', 'price', 'closingprice'),
    volume: find('volume', 'tottrdqty', 'ttltrdqty', 'totaltradedquantity', 'chttltrdqty', 'volumeqty'),
    symbol: find('symbol', 'ticker', 'tckrsymb', 'tradingsymbol', 'chsymbol'),
  }
  if (cols.day < 0 || cols.close < 0)
    throw Error('Include Date and Close columns. You can also include Open, High, Low and Volume.')
  const full = cols.open >= 0 && cols.high >= 0 && cols.low >= 0
  const days = new Set(),
    symbols = new Set()
  const bars = rows
    .map((row, i) => {
      const line = i + 2,
        day = tradingDay(row[cols.day])
      if (!day) throw Error('Check the date on row ' + line + '. Use YYYY-MM-DD or DD-MM-YYYY.')
      if (days.has(day))
        throw Error('More than one record for ' + day + '. Use one stock and one row per date.')
      days.add(day)
      const symbol = row[cols.symbol]?.trim().toUpperCase()
      if (symbol) symbols.add(symbol)
      if (symbols.size > 1) throw Error('This file contains multiple stocks. Select one company at a time.')
      const b = { day }
      for (const key of ['close', 'open', 'high', 'low', 'volume']) {
        if (cols[key] < 0) continue
        const n = price(row[cols[key]])
        if (!Number.isFinite(n) || (key === 'volume' ? n < 0 : n <= 0) || n > 1e15)
          throw Error(
            'Invalid ' + key + ' on row ' + line + '. Use plain numbers in rupees, with no missing values.',
          )
        b[key] = n
      }
      if (full && (b.low > Math.min(b.open, b.close) || b.high < Math.max(b.open, b.close)))
        throw Error('High or low is inconsistent on row ' + line + '.')
      return b
    })
    .sort((a, b) => a.day.localeCompare(b.day))
  return { bars: bars.slice(-500), total: bars.length, symbol: [...symbols][0]?.slice(0, 28), full }
}

// Same standardized 7-feature ridge model and 60 walk-forward evaluations as Django.
function fit(x, y, index, horizon) {
  const n = index - horizon + 1,
    target = y.slice(0, n)
  const avg = mean(target),
    width = x[0].length
  const columns = Array.from({ length: width }, (_, j) => x.slice(0, n).map((row) => row[j]))
  const means = columns.map(mean),
    scales = columns.map((v) => {
      const s = std(v)
      return s < 1e-8 ? 1 : s
    })
  const z = columns.map((v, j) => v.map((a) => (a - means[j]) / scales[j]))
  const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0)
  const centered = target.map((v) => v - avg)
  const eq = z.map((v, i) => [...z.map((u, j) => dot(u, v) + (i === j ? 50 : 0)), dot(v, centered)])
  // Ridge regularisation makes the normal equations positive definite.
  for (let i = 0; i < width; i++) {
    const scale = eq[i][i]
    for (let k = i; k <= width; k++) eq[i][k] /= scale
    for (let j = 0; j < width; j++) {
      if (i === j) continue
      const f = eq[j][i]
      for (let k = i; k <= width; k++) eq[j][k] -= f * eq[i][k]
    }
  }
  return avg + x[index].reduce((sum, xj, j) => sum + ((xj - means[j]) / scales[j]) * eq[j][width], 0)
}
export function forecast(bars, h) {
  if (bars.length < 200) return null
  const log = bars.map((b) => Math.log(b.close)),
    dx = log.slice(1).map((v, i) => v - log[i])
  const x = log
    .slice(20)
    .map((v, i) => [
      ...[1, 2, 5, 10, 20].map((k) => v - log[i + 20 - k]),
      std(dx.slice(i + 15, i + 20)),
      std(dx.slice(i, i + 20)),
    ])
  const series = log.slice(20),
    y = series.slice(h).map((v, i) => v - series[i])
  let error = 0,
    base = 0
  for (let i = y.length - 60; i < y.length; i++) {
    error += Math.abs(Math.expm1(fit(x, y, i, h) - y[i]))
    base += Math.abs(Math.expm1(-y[i]))
  }
  const predicted = fit(x, y, x.length - 1, h)
  const target = bars.at(-1).close * Math.exp(predicted)
  if (!Number.isFinite(target + error + base) || target < 0.01) return null
  return {
    target,
    change: Math.expm1(predicted) * 100,
    mape: (error * 100) / 60,
    baseline: (base * 100) / 60,
  }
}

export function simulate(bars, { fast, slow, fee, amount }) {
  if (!bars[0].open || bars.length < slow + 10) return null
  const rate = fee / 10000,
    start = Math.max(slow, bars.length - 252)
  const passive = amount / (bars[start].open * (1 + rate))
  let cash = amount,
    units = 0,
    orders = 0
  const rows = []
  for (let i = start; i < bars.length; i++) {
    const b = bars[i],
      sma = (n) => mean(bars.slice(i - n, i).map((v) => v.close))
    const buy = sma(fast) > sma(slow)
    if (buy !== Boolean(units)) {
      if (buy) {
        units = cash / (b.open * (1 + rate))
        cash = 0
      } else {
        cash = units * b.open * (1 - rate)
        units = 0
      }
      orders++
    }
    rows.push({ day: b.day, active: cash + units * b.close, passive: passive * b.close })
  }
  return {
    rows,
    orders,
    active: (rows.at(-1).active / amount - 1) * 100,
    passive: (rows.at(-1).passive / amount - 1) * 100,
  }
}
