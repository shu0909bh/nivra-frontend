import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Search, X, LoaderCircle, CircleUserRound, LogOut } from 'lucide-react'
import { request, setSession } from './api'

export function StockSearch({ select }) {
  const [query, change] = useState('')
  const [data, setData] = useState({})
  const [active, setActive] = useState(-1)
  const input = useRef(null)
  const q = query.trim()
  const rows = data.q === q ? data.rows : null
  useEffect(() => {
    function shortcut(e) {
      if (
        e.key === '/' &&
        !['INPUT', 'TEXTAREA'].includes(e.target.tagName) &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault()
        input.current.focus()
      }
    }
    document.addEventListener('keydown', shortcut)
    return () => document.removeEventListener('keydown', shortcut)
  }, [])
  useEffect(() => {
    if (!q) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const result = await request('/stocks/search/?q=' + encodeURIComponent(q), {
          signal: controller.signal,
        })
        setData({ q, rows: result.results })
      } catch (err) {
        if (!controller.signal.aborted) setData({ q, rows: [], error: err.message })
      }
    }, 220)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [q])
  function choose(symbol) {
    select(symbol)
    change('')
    setActive(-1)
    input.current.blur()
  }
  function onKey(e) {
    if (e.isComposing) return
    if (e.key === 'Escape') change('')
    if (!rows?.length) return
    if (e.key === 'Enter') choose(rows[Math.max(0, active)].symbol)
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault()
      const next = Math.max(0, Math.min(rows.length - 1, active + (e.key === 'ArrowUp' ? -1 : 1)))
      setActive(next)
      document.getElementById('choice-' + next)?.scrollIntoView({ block: 'nearest' })
    }
  }
  return (
    <div
      className="search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) change('')
      }}
    >
      <Search size={17} />
      <input
        ref={input}
        aria-label="Search NSE stocks"
        placeholder="Search NSE stocks"
        value={query}
        onKeyDown={onKey}
        maxLength={50}
        onChange={(e) => {
          change(e.target.value)
          setActive(-1)
        }}
      />
      {!q ? (
        <kbd>/</kbd>
      ) : (
        <button aria-label="Clear search" onClick={() => change('')}>
          <X size={16} />
        </button>
      )}
      {q && (
        <div className="results">
          {!rows ? (
            <p>Searching…</p>
          ) : !rows.length ? (
            <p>{data.error || 'No matching NSE equities'}</p>
          ) : (
            rows.map((r, i) => (
              <button
                key={r.symbol}
                id={'choice-' + i}
                className={active === i ? 'highlight' : ''}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(r.symbol)}
              >
                <span>
                  <b>{r.symbol}</b>
                  <small>{r.name}</small>
                </span>
                <ArrowUpRight size={16} />
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}

export function Modal({ title, children, close }) {
  const ref = useRef(null)
  useEffect(() => {
    const dlg = ref.current
    dlg.showModal()
    dlg.querySelector('.search input')?.focus()
    return () => dlg.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-body">
        <div className="row">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Account({
  user,
  signIn,
  logOut,
  close,
  hosted = false,
  setup = false,
  checking = false,
  offline = false,
}) {
  const [register, toggle] = useState(false)
  const [busy, loading] = useState(false)
  const [error, fail] = useState('')
  async function submit(e) {
    e.preventDefault()
    const body = Object.fromEntries(new FormData(e.currentTarget))
    fail('')
    loading(true)
    try {
      const data = await request('/auth/' + (register ? 'register' : 'login') + '/', { body })
      setSession({ access: data.access, refresh: data.refresh })
      signIn(data.user || (await request('/auth/me/', { auth: true })))
      close()
    } catch (err) {
      fail(err.message)
    } finally {
      loading(false)
    }
  }
  if (user)
    return (
      <Modal title="Your account" close={close}>
        <p>
          <CircleUserRound size={18} /> {user.username}
        </p>
        <p>{user.email}</p>
        <p>{user.watchlist.length} stocks saved to your account.</p>
        <button
          className="primary"
          onClick={() => {
            logOut()
            close()
          }}
        >
          <LogOut size={16} /> Sign out
        </button>
      </Modal>
    )
  return (
    <Modal
      title={
        hosted
          ? register
            ? 'Set up owner access'
            : 'Owner sign in'
          : register
            ? 'Create your account'
            : 'Sign in'
      }
      close={close}
    >
      <p>
        {hosted
          ? register
            ? 'Use the one-time NIVRA_SETUP_CODE from your private Render environment. Create a password of at least 12 characters.'
            : 'Private access to your market dashboard. Anyone can analyse a CSV without signing in.'
          : 'Save a personal watchlist across devices.'}{' '}
        Reloading signs you out.
      </p>
      {checking && <small role="status">Connecting to the private server…</small>}
      {offline && <p role="alert">Server unavailable. Reopen this window to retry.</p>}
      <form onSubmit={submit}>
        {hosted && register && (
          <label>
            Owner setup code
            <input name="setup_code" type="password" autoComplete="off" required />
          </label>
        )}
        <label>
          Username
          <input autoComplete="username" name="username" required maxLength={150} />
        </label>
        {register && (
          <label>
            Email
            <input autoComplete="email" name="email" type="email" required />
          </label>
        )}
        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete={register ? 'new-password' : 'current-password'}
            required
            minLength={hosted && register ? 12 : 8}
          />
        </label>
        {register && (
          <label>
            Confirm password
            <input
              type="password"
              name="password2"
              autoComplete="new-password"
              required
              minLength={hosted && register ? 12 : 8}
            />
          </label>
        )}
        {error && (
          <p role="alert" className="negative">
            {error}
          </p>
        )}
        <button disabled={busy} className="primary">
          {busy && <LoaderCircle className="spin" size={17} />}
          {register ? 'Create account' : 'Sign in'}
        </button>
      </form>
      {(!hosted || setup) && (
        <button
          className="text-btn"
          disabled={busy}
          onClick={() => {
            toggle(!register)
            fail('')
          }}
        >
          {register
            ? 'Already registered? Sign in'
            : hosted
              ? 'Set up owner access'
              : 'New here? Create account'}
        </button>
      )}
    </Modal>
  )
}
