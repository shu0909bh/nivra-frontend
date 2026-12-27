import { useEffect, useState } from 'react'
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
import { Home } from './Home'
import { useMarket } from './useMarket'
import { ModelGuide } from './Forecast'
import { Terminal } from './Terminal'
import { Comparison, Backtest, Markets } from './Research'
import { Alerts } from './Alerts'
import './index.css'

const pages = {
  home: 'Home',
  markets: 'Markets',
  terminal: 'Terminal',
  compare: 'Compare',
  backtest: 'Backtest',
  watchlist: 'Watchlist',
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
  return [Object.hasOwn(pages, page) ? page : 'home', /^[A-Z0-9.&-]{1,20}$/.test(sym) ? sym : 'RELIANCE']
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

export default function App({ owner = null, onExit }) {
  const [[page, symbol], navigate] = useState(route)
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
  const focus =
    page === 'markets'
      ? stocks
      : page === 'home'
        ? stocks.slice(0, 5)
        : page === 'watchlist'
          ? watchStocks
          : []
  const market = useMarket(symbol, focus)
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
      (page === 'home'
        ? 'Indian stock research'
        : page === 'terminal'
          ? symbol + ' · Terminal'
          : pages[page]) + ' — Nivra'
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
  }, [modal])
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
  const nav = Object.entries(pages).map(([key, title]) => (
    <button key={key} aria-current={page === key ? 'page' : undefined} onClick={() => go(key)}>
      {title}
    </button>
  ))
  return (
    <>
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
      <header className={page === 'home' ? 'over' : ''}>
        <div className="wrap topbar">
          <button className="brand" onClick={() => go('home')} aria-label="Nivra home">
            <Brand />
          </button>
          <nav aria-label="Main">{nav}</nav>
          <div className="toolbar">
            <button
              className="icon search-key"
              onClick={search}
              aria-label="Search NSE"
              title="Search (Ctrl K)"
            >
              <Search size={19} />
            </button>
            <button className="icon" aria-label="Price alerts" title="Alerts" onClick={() => show('alert')}>
              <Bell size={19} />
            </button>
            <button className="sign-btn" onClick={() => show('account')}>
              {user && <CircleUserRound size={16} />}
              <span>{user?.username || 'Sign in'}</span>
              {!user && <ArrowUpRight size={16} />}
            </button>
            <button className="icon mobile-menu" onClick={() => show('menu')} aria-label="Open menu">
              <Menu size={21} />
            </button>
          </div>
        </div>
      </header>
      <main id="main" tabIndex="-1" className={page === 'home' ? '' : 'inner'} key={page}>
        {page === 'home' && <Home {...{ stocks, market, pick, go, search, guide }} />}
        {page === 'terminal' && (
          <Terminal {...{ market, symbol, watch, search, guide, go }} alert={() => show('alert')} />
        )}
        {page === 'markets' && <Markets {...{ stocks, market, pick, watch, search }} />}
        {page === 'watchlist' && (
          <>
            <Markets stocks={watchStocks} saved {...{ market, pick, watch, search }} />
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
        {page === 'compare' && <Comparison symbols={compare} update={setCompare} find={() => show('add')} />}
        {page === 'backtest' && <Backtest symbol={symbol} search={() => show('strategy')} />}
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
      {modal === 'menu' && (
        <Modal title="Navigation" close={close}>
          <nav className="drawer">
            <button onClick={search}>Find a stock</button>
            {nav}
          </nav>
          <button className="link" onClick={() => show('status')}>
            <Database size={15} />
            Data connections
          </button>
        </Modal>
      )}
      {['add', 'search', 'strategy'].includes(modal) && (
        <Modal title={modal === 'add' ? 'Add to comparison' : 'Find a stock'} close={close}>
          <StockSearch select={select} />
          <p>
            {health?.instruments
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
          logOut={() => {
            closeSession()
            onExit?.()
            signIn(null)
            jump(0)
          }}
        />
      )}
      {modal === 'guide' && <ModelGuide close={close} />}
      {modal === 'status' && (
        <Modal title="Data connections" close={close}>
          {health?.ok ? (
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
      <Alerts
        key={user?.id || 'guest'}
        owner={user?.id}
        symbol={symbol}
        quote={market.quotes[symbol]}
        visible={modal === 'alert'}
        close={close}
        login={() => show('account')}
        notify={tell}
        go={pick}
      />
      {notice && (
        <div className="toast" role="status">
          {notice}
          <button aria-label="Dismiss" onClick={() => tell('')}>
            <X size={17} />
          </button>
        </div>
      )}
    </>
  )
}
