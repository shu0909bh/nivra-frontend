import { createElement, useEffect, useState } from 'react'
import {
  Bell,
  Search,
  Menu,
  ArrowUpRight,
  Check,
  X,
  Database,
  Settings2,
  CircleUserRound,
  Activity,
} from 'lucide-react'
import { closeSession, request } from './api'
import { Modal, StockSearch, Account } from './Controls'
import { Brand } from './shared'
import { Dashboard, ForecastPage, Movers, Admin, Theme } from './Workspace'
import { CsvSection } from './Import'
import {
  LayoutDashboard,
  ChartCandlestick,
  ChartNoAxesCombined,
  BrainCircuit,
  Gauge,
  GitCompareArrows,
  FlaskConical,
  Star,
  FileUp,
  ShieldCheck,
  TrendingUpDown,
  LogOut,
} from 'lucide-react'
import { Waiting } from './shared'
import { dateLabel } from './api'
import { useMarket } from './useMarket'
import { ModelGuide } from './Forecast'
import { Terminal } from './Terminal'
import { Comparison, Backtest, Markets } from './Research'
import { Alerts } from './Alerts'
import './index.css'

const pages = {
  dashboard: 'Dashboard',
  markets: 'Markets',
  movers: 'Top movers',
  terminal: 'Charts',
  forecasts: 'ML forecasts',
  accuracy: 'Accuracy',
  compare: 'Compare',
  backtest: 'Backtest',
  watchlist: 'Watchlist',
  alerts: 'Price alerts',
  import: 'Import CSV',
  admin: 'Admin panel',
}
const icons = {
  dashboard: LayoutDashboard,
  markets: ChartNoAxesCombined,
  movers: TrendingUpDown,
  terminal: ChartCandlestick,
  forecasts: BrainCircuit,
  accuracy: Gauge,
  compare: GitCompareArrows,
  backtest: FlaskConical,
  watchlist: Star,
  alerts: Bell,
  import: FileUp,
  admin: ShieldCheck,
}
const stocks = [
  'RELIANCE',
  'TCS',
  'HDFCBANK',
  'INFY',
  'SBIN',
  'ICICIBANK',
  'BHARTIARTL',
  'ITC',
  'WIPRO',
  'AXISBANK',
  'LT',
  'MARUTI',
]
function route() {
  const [page, raw] = location.hash.slice(1).split('/')
  let sym
  try {
    sym = decodeURIComponent(raw || '')
  } catch {
    sym = ''
  }
  return [Object.hasOwn(pages, page) ? page : 'dashboard', /^[A-Z0-9.&-]{1,20}$/.test(sym) ? sym : 'RELIANCE']
}
function loadList() {
  try {
    const data = JSON.parse(localStorage.getItem('nivra-list') || '[]')
    return data.filter((s) => typeof s === 'string' && /^[A-Z0-9.&-]{1,20}$/.test(s)).slice(0, 30)
  } catch {
    return []
  }
}

function FeedCheck() {
  const [result, set] = useState(null)
  const [busy, work] = useState(false)
  async function test() {
    work(true)
    set(null)
    try {
      set(await request('/stocks/upstox/', { body: {} }))
    } catch (e) {
      set({ ok: false, detail: e.message })
    } finally {
      work(false)
    }
  }
  return (
    <>
      <button className="outline" disabled={busy} onClick={test}>
        <Activity size={16} />
        {busy ? 'Checking…' : 'Test Upstox access'}
      </button>
      {result && (
        <p role="status" className={result.ok ? 'positive' : 'negative'}>
          {result.detail}
        </p>
      )}
    </>
  )
}

export default function App({ owner = null, onExit, collection, reload, collectionError }) {
  const [[wanted, symbol], navigate] = useState(route)
  const archive = Boolean(owner && !owner.is_owner)
  const page = wanted === 'admin' && !owner?.is_owner ? 'dashboard' : wanted
  const [modal, show] = useState('')
  const [user, signIn] = useState(owner)
  const [guest, setGuest] = useState(loadList)
  const [busy, working] = useState(false)
  const [notice, tell] = useState('')
  const [compare, setCompare] = useState([symbol, symbol === 'TCS' ? 'INFY' : 'TCS'])
  const [offset, jump] = useState(0)
  const [health, server] = useState(null)
  const list = user?.watchlist ?? guest
  const watchStocks = list.slice(offset, offset + 12)
  const focus = archive
    ? []
    : page === 'markets' || page === 'movers'
      ? stocks
      : page === 'dashboard'
        ? [...new Set([...watchStocks.slice(0, 5), ...stocks.slice(0, 6)])]
        : page === 'watchlist'
          ? watchStocks
          : []
  const market = useMarket(
    symbol,
    focus,
    ['dashboard', 'terminal', 'forecasts', 'alerts'].includes(page) ||
      (!archive && ['movers', 'markets', 'watchlist'].includes(page)),
  )
  const rows = archive
    ? collection?.rows || []
    : [...new Set([symbol, ...focus])].flatMap((s) =>
        market.quotes[s]
          ? [{ ...market.quotes[s], trend: market.items[s]?.bars.slice(-22).map((b) => b.close) }]
          : [],
      )
  const overview = archive
    ? {
        quotes: Object.fromEntries(rows.map((q) => [q.symbol, q])),
        items: Object.fromEntries(
          rows.map((q) => [
            q.symbol,
            {
              name: q.name,
              bars: q.trend.map((close) => ({ close })),
              technicals: { rsi: q.rsi, returns: { 21: q.monthly } },
            },
          ]),
        ),
        errors: {},
        retry: reload,
      }
    : market
  const archivedSymbols = archive ? rows.map((r) => r.symbol) : stocks
  const latestDay = rows.reduce((d, r) => (d > r.as_of ? d : r.as_of), '')
  const ranked = rows.filter((r) => r.as_of === latestDay)
  const go = (name, s = symbol) => {
    if (name === 'compare' && page !== 'compare') setCompare([s, s === 'TCS' ? 'INFY' : 'TCS'])
    show('')
    tell('')
    window.location.assign('#' + name + '/' + encodeURIComponent(s))
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  const close = () => show('')
  const pick = (s) => go('terminal', s)
  const search = () => show('search')
  const guide = () => show('guide')
  function select(s) {
    if (modal === 'add') {
      if (compare.includes(s)) {
        tell('Already in comparison.')
        close()
        return
      }
      setCompare((prev) => [...prev, s])
      close()
      return
    }
    if (modal === 'strategy') go('backtest', s)
    else if (['forecasts', 'accuracy', 'alerts', 'backtest'].includes(page)) go(page, s)
    else pick(s)
  }
  useEffect(() => {
    const change = () => {
      navigate(route())
      show('')
      jump(0)
    }
    const key = (e) => {
      if (e.key === 'Escape') show('')
      if (document.querySelector('dialog[open]')) return
      if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') ||
        (e.key === '/' && !e.target.matches('input,textarea,select'))
      ) {
        e.preventDefault()
        show('search')
      }
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('hashchange', change)
      window.removeEventListener('keydown', key)
    }
  }, [])
  useEffect(() => {
    document.title =
      (page === 'dashboard' ? 'Dashboard' : page === 'terminal' ? symbol + ' · Terminal' : pages[page]) +
      ' — Nivra'
  }, [symbol, page])
  useEffect(() => {
    let active = true
    request('/health/')
      .then((h) => {
        if (active) server(h)
      })
      .catch(() => {
        if (active) server({ ok: false })
      })
    return () => {
      active = false
    }
  }, [])
  async function toggle(s) {
    if (busy) return
    const remove = list.includes(s)
    working(true)
    try {
      let next
      if (user) {
        const data = await request('/auth/watchlist/', {
          auth: true,
          body: { symbol: s },
          method: remove ? 'DELETE' : 'POST',
        })
        next = data.watchlist
        signIn((prev) => (prev?.id === user.id ? { ...prev, watchlist: next } : prev))
      } else {
        if (!remove && list.length >= 30) throw new Error('Your watchlist is full. Remove a stock first.')
        next = remove ? list.filter((k) => k !== s) : [...list, s]
        setGuest(next)
        localStorage.setItem('nivra-list', JSON.stringify(next))
      }
      if (offset >= next.length) jump(0)
      tell(s + (remove ? ' removed from watchlist.' : ' saved to watchlist.'))
    } catch (e) {
      tell(e.message)
    } finally {
      working(false)
    }
  }
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => tell(''), 5500)
    return () => clearTimeout(timer)
  }, [notice])
  const watch = { user, list, busy, toggle }
  function exit() {
    closeSession()
    if (onExit) onExit()
    else {
      signIn(null)
      close()
      go('dashboard')
    }
  }
  const nav = Object.entries(pages)
    .filter(([key]) => key !== 'admin' || user?.is_owner)
    .map(([key, title]) => (
      <button key={key} aria-current={page === key ? 'page' : undefined} onClick={() => go(key)}>
        {createElement(icons[key], { size: 17 })}
        {title}
      </button>
    ))
  return (
    <div className="workspace">
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main').focus()
        }}
      >
        Skip to content
      </a>
      <aside className="rail">
        <button className="brand" onClick={() => go('dashboard')} aria-label="Nivra home">
          <Brand />
        </button>
        <nav aria-label="Workspace">{nav}</nav>
        <div className="rail-end">
          <button onClick={() => show('status')}>
            <Database size={16} />
            Data sources
          </button>
          {user && (
            <button onClick={exit}>
              <LogOut size={16} />
              Sign out
            </button>
          )}
        </div>
      </aside>
      <div className="workspace-body">
        <header className="work-top">
          <div className="wrap topbar">
            <button className="icon mobile-menu" onClick={() => show('menu')} aria-label="Open menu">
              <Menu size={21} />
            </button>
            <button className="search-stock" onClick={search} aria-label="Search stocks">
              <Search size={17} />
              <span>Search stocks</span>
              <kbd>Ctrl K</kbd>
            </button>
            <div className="toolbar">
              <Theme />
              <button className="icon" aria-label="Open price alerts" onClick={() => go('alerts')}>
                <Bell size={19} />
              </button>
              <button
                className="sign-btn"
                aria-label={user ? 'Account for ' + user.username : 'Sign in'}
                onClick={() => show('account')}
              >
                <CircleUserRound size={17} />
                <span>{user?.username || 'Sign in'}</span>
              </button>
            </div>
          </div>
        </header>
        {archive && page !== 'import' && (
          <div className="archive-note">
            <div className="wrap row">
              <span>
                <i />
                Historical prices {collection ? '· ' + dateLabel(collection.as_of) : '· Research archive'}
              </span>
              <button onClick={() => show('status')}>
                Data source <ArrowUpRight size={14} />
              </button>
            </div>
          </div>
        )}
        <main id="main" tabIndex="-1" className="inner">
          {page === 'dashboard' && (
            <Dashboard {...{ watch, market, rows, symbol, pick, go, search, archive }} />
          )}
          {page === 'terminal' && (
            <Terminal {...{ market, symbol, watch, search, go }} alert={() => go('alerts')} />
          )}
          {(page === 'forecasts' || page === 'accuracy') && (
            <ForecastPage
              key={symbol}
              {...{ market, symbol, search, guide, go, archive }}
              accuracy={page === 'accuracy'}
            />
          )}
          {page === 'markets' && (
            <Markets stocks={archivedSymbols} market={overview} {...{ pick, watch, search, archive }} />
          )}
          {page === 'movers' && (
            <div className="wrap page">
              <div className="eyebrow">MARKET BREADTH</div>
              <div className="row title-row">
                <h1>Top movers</h1>
                <button className="outline" onClick={() => go('markets')}>
                  All stocks <ArrowUpRight size={15} />
                </button>
              </div>
              <p className="intro">
                {ranked.length} stocks in the {archive ? 'research archive' : 'selected basket'}{' '}
                {latestDay && '· ' + dateLabel(latestDay)} · Ranked by change from the previous close.
              </p>
              {ranked.length ? (
                <Movers rows={ranked} pick={pick} />
              ) : (
                <Waiting error={market.errors[symbol]} retry={market.retry} />
              )}
            </div>
          )}
          {page === 'admin' && user?.is_owner && <Admin health={health} check={() => show('status')} />}
          {page === 'import' && <CsvSection guide={guide} />}
          {archive && !collection && ['markets', 'dashboard', 'watchlist', 'movers'].includes(page) && (
            <Waiting error={collectionError} retry={reload} />
          )}
          {page === 'watchlist' && (
            <>
              <Markets stocks={watchStocks} saved market={overview} {...{ pick, watch, search, archive }} />
              {list.length > 12 && (
                <div className="pager">
                  <button disabled={!offset} onClick={() => jump(offset - 12)}>
                    Previous
                  </button>
                  {1 + offset / 12} / {Math.ceil(list.length / 12)}
                  <button disabled={offset + 12 >= list.length} onClick={() => jump(offset + 12)}>
                    Next
                  </button>
                </div>
              )}
            </>
          )}
          {page === 'compare' && (
            <Comparison symbols={compare} update={setCompare} find={() => show('add')} />
          )}
          {page === 'backtest' && <Backtest symbol={symbol} search={() => show('strategy')} />}
          <Alerts
            key={user?.id || 'guest'}
            owner={user?.id}
            symbol={symbol}
            quote={market.quotes[symbol]}
            visible={page === 'alerts'}
            search={search}
            archive={archive}
            close={close}
            login={() => show('account')}
            notify={tell}
            go={pick}
          />
        </main>
        <footer>
          <div className="wrap row">
            <button onClick={() => go('home')} aria-label="Nivra">
              <Brand />
            </button>
            <small>For research only. Forecasts can be wrong and quotes may be delayed.</small>
            <button className="link" onClick={() => show('status')}>
              <Settings2 size={16} />
              Data connections
            </button>
          </div>
        </footer>
      </div>
      {modal === 'menu' && (
        <Modal title="Navigation" close={close}>
          <nav className="drawer">
            <button onClick={search}>Find a stock</button>
            {nav}
            {user && (
              <button onClick={exit}>
                <LogOut size={17} />
                Sign out
              </button>
            )}
          </nav>
          <button className="link" onClick={() => show('status')}>
            <Database size={15} />
            Data connections
          </button>
        </Modal>
      )}
      {['add', 'search', 'strategy'].includes(modal) && (
        <Modal title={modal === 'add' ? 'Add to comparison' : 'Find a stock'} close={close}>
          {!archive || collection ? (
            <StockSearch select={select} rows={archive ? rows : undefined} />
          ) : (
            <Waiting error={collectionError} retry={reload} />
          )}
          <p>
            {archive
              ? rows.length + ' historical stocks'
              : health?.instruments
                ? health.instruments.toLocaleString('en-IN') + ' NSE equities'
                : 'NSE equity directory'}{' '}
            · Search by company or symbol
          </p>
          <div className="quick">
            {stocks.slice(0, 6).map((s) => (
              <button key={s} onClick={() => select(s)}>
                {s}
                <ArrowUpRight size={15} />
              </button>
            ))}
          </div>
        </Modal>
      )}
      {modal === 'account' && (
        <Account
          user={user}
          close={close}
          signIn={(u) => {
            signIn(u)
            jump(0)
          }}
          logOut={exit}
        />
      )}
      {modal === 'guide' && <ModelGuide close={close} />}
      {modal === 'status' && (
        <Modal title="Data connections" close={close}>
          {archive ? (
            <>
              <p>
                Historical research · {rows.length} Indian equities. Charts and forecasts start from the
                available daily observations through {collection && dateLabel(collection.as_of)}. There is no
                live quote feed on member accounts.
              </p>
              <p>
                Historical adjustments, gaps and corporate actions may affect results. Use Import CSV to study
                another period on this device.
              </p>
              {collection && (
                <a href={collection.url} target="_blank" rel="noreferrer" className="link">
                  View the Kaggle dataset <ArrowUpRight size={16} />
                </a>
              )}
            </>
          ) : health?.ok ? (
            <>
              <div className="row ret">
                <span>PostgreSQL</span>
                <b className="positive">
                  <Check size={14} /> Connected
                </b>
              </div>
              <div className="row ret">
                <span>NSE instruments</span>
                <b>{health.instruments.toLocaleString('en-IN')}</b>
              </div>
              <div className="row ret">
                <span>Daily prices</span>
                <b>{{ upstox: 'Upstox', neo: 'Kotak Neo', yahoo: 'Yahoo Finance' }[health.history]}</b>
              </div>
              <div className="row ret">
                <span>Quote feed</span>
                <b>{health.quotes ? health.quotes + ' configured' : 'Daily close only'}</b>
              </div>
              <p>
                {health.notice ||
                  'Live labels require a recent trade during market hours. The active dashboard refreshes quotes every eight seconds.'}
              </p>
              {health.market_enabled && (
                <>
                  {health.private ? (
                    <p>
                      Add or replace <code>UPSTOX_ACCESS_TOKEN</code> in your private Render environment and
                      deploy the change to start quote polling.
                    </p>
                  ) : (
                    <p>
                      Run <code>py -3.12 start.py --upstox</code> to change your local token.
                    </p>
                  )}
                  <FeedCheck />
                </>
              )}
              <button className="primary" onClick={() => pick(symbol)}>
                <Activity size={17} />
                Inspect {symbol}
              </button>
            </>
          ) : (
            <p>Check that your Django server and PostgreSQL are running.</p>
          )}
        </Modal>
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
          <button aria-label="Dismiss" onClick={() => tell('')}>
            <X size={17} />
          </button>
        </div>
      )}
    </div>
  )
}
