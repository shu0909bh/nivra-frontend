import { useState } from 'react'
import { ArrowUpRight, Search, ArrowRight, CalendarDays } from 'lucide-react'
import { Brand, Move, Waiting, Spark } from './shared'
import { Account, Modal, StockSearch } from './Controls'
import { Home } from './Home'
import { ModelGuide } from './Forecast'
import { dateLabel, money, setArchive } from './api'
import { useResult } from './useResult'
import { Theme, Movers } from './Workspace'
import App from './App'

function jump(id) {
  document
    .getElementById(id)
    ?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
    })
}
export function Site() {
  const [modal, show] = useState(location.hash === '#setup' ? 'setup' : '')
  const [user, login] = useState(null)
  const [next, target] = useState(['dashboard', 'RELIANCE'])
  const [preview, inspect] = useState(null)
  const { value, error, retry } = useResult('/research/summary/')
  const close = () => show('')
  const guide = () => show('guide')
  function start(page = 'dashboard', symbol = 'RELIANCE', mode = 'signup') {
    target([page, symbol])
    show(mode)
  }
  function choose(sym) {
    inspect(value.rows.find((row) => row.symbol === sym))
    show('preview')
  }
  function onEnter(who) {
    setArchive(!who.is_owner)
    window.history.replaceState(null, '', '#' + next[0] + '/' + encodeURIComponent(next[1]))
    login(who)
    window.scrollTo({ top: 0 })
  }
  if (user)
    return (
      <App
        owner={user}
        collection={value}
        reload={retry}
        collectionError={error}
        onExit={() => {
          location.hash = ''
          location.reload()
        }}
      />
    )
  return (
    <div className="welcome">
      <a className="skip" href="#pulse">
        Skip to market overview
      </a>
      <header className="over">
        <div className="wrap topbar">
          <button className="brand" onClick={() => window.scrollTo({ top: 0 })} aria-label="Nivra home">
            <Brand />
          </button>
          <nav aria-label="Main">
            <button aria-current="page" onClick={() => window.scrollTo({ top: 0 })}>
              Home
            </button>
            <button onClick={() => jump('pulse')}>Markets</button>
            <button onClick={() => jump('research-tools')}>Research tools</button>
            <button onClick={() => jump('about-model')}>Methodology</button>
          </nav>
          <div className="toolbar">
            <Theme />
            <button className="sign-btn" onClick={() => start('dashboard', 'RELIANCE', 'login')}>
              Sign in <ArrowUpRight size={16} />
            </button>
          </div>
        </div>
      </header>
      <main>
        <Home
          visitor
          go={(k) => start(k === 'signup' ? 'dashboard' : k)}
          guide={guide}
          search={() => show('search')}
        >
          <section id="pulse" className="wrap public-markets">
            <div className="eyebrow">
              <CalendarDays size={16} />
              Historical research {value && ' · ' + dateLabel(value.as_of)}
            </div>
            <div className="row title-row">
              <h2>Market overview</h2>
              <button className="link" onClick={() => show('search')}>
                <Search size={16} /> Search stocks
              </button>
            </div>
            {value ? (
              <>
                <p className="intro">
                  A snapshot of {value.rows.length} NSE equities from the research archive. Prices reflect
                  that session’s close.
                </p>
                <Movers rows={value.rows} pick={choose} limit={4} />
                <div className="row source-footer">
                  <a className="link" target="_blank" rel="noreferrer" href={value.url}>
                    Historical dataset <ArrowUpRight size={15} />
                  </a>
                  <button className="link" onClick={() => start('markets')}>
                    Explore all {value.rows.length} stocks <ArrowRight size={16} />
                  </button>
                </div>
              </>
            ) : (
              <Waiting label="Opening the market archive" error={error} retry={retry} />
            )}
          </section>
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
      {['login', 'signup', 'setup'].includes(modal) && (
        <Account
          key={modal}
          hosted
          start={modal === 'signup'}
          setup={modal === 'setup'}
          close={close}
          signIn={onEnter}
        />
      )}
      {modal === 'guide' && <ModelGuide close={close} />}
      {modal === 'search' && (
        <Modal title="Find a stock" close={close}>
          {value ? (
            <>
              <StockSearch rows={value.rows} select={choose} />
              <p>
                {value.rows.length} stocks · Historical close on {dateLabel(value.as_of)}
              </p>
              <div className="quick">
                {value.rows.slice(0, 6).map((q) => (
                  <button key={q.symbol} onClick={() => choose(q.symbol)}>
                    {q.symbol}
                    <Move value={q.change_percent} />
                  </button>
                ))}
              </div>
            </>
          ) : (
            <Waiting error={error} retry={retry} label="Loading symbols" />
          )}
        </Modal>
      )}
      {modal === 'preview' && (
        <Modal title={preview.symbol} close={close}>
          <p>
            {preview.name} · {dateLabel(preview.as_of)}
          </p>
          <div className="row">
            <h2>{money(preview.price)}</h2>
            <Move value={preview.change_percent} arrow />
          </div>
          <div className="trend-preview">
            <Spark bars={preview.trend.map((close) => ({ close }))} />
          </div>
          <small>22 historical sessions · INR</small>
          <div className="inline lower">
            <button className="primary" onClick={() => start('terminal', preview.symbol, 'login')}>
              Sign in to open chart
            </button>
            <button className="link" onClick={() => start('terminal', preview.symbol)}>
              Create account
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
