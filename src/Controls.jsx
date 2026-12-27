import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Search, X, LoaderCircle, CircleUserRound, LogOut } from 'lucide-react'
import { request, setSession } from './api'

export function StockSearch({ select, rows: archive }) {
  const [query, change] = useState('')
  const [data, setData] = useState({})
  const [active, setActive] = useState(-1)
  const input = useRef(null)
  const q = query.trim()
  const rows = archive
    ? archive
        .filter((r) => (r.symbol + ' ' + r.name).toLowerCase().includes(q.toLowerCase()))
        .sort(
          (a, b) =>
            Number(b.symbol.startsWith(q.toUpperCase())) - Number(a.symbol.startsWith(q.toUpperCase())),
        )
        .slice(0, 12)
    : data.q === q
      ? data.rows
      : null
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
    if (!q || archive) return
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
  }, [q, archive])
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

function setupValue(raw) {
  const value = raw.trim().replace(/^NIVRA_SETUP_CODE\s*=\s*/, '')
  const wrapped = value.match(/^(["'])(.*)\1$/)
  return wrapped ? wrapped[2].trim() : value
}

export function Account({
  user,
  signIn,
  logOut,
  close,
  hosted = false,
  setup = false,
  start = false,
  checking = false,
  offline = false,
}) {
  const [register, toggle] = useState(start || setup)
  const [busy, loading] = useState(false)
  const [error, fail] = useState('')
  const [codeError, setCodeError] = useState('')
  const [closed, setClosed] = useState(false)
  const codeInput = useRef(null)
  function rejectCode(message) {
    fail('')
    setCodeError(message)
    codeInput.current?.focus()
    codeInput.current?.select()
  }
  async function submit(e) {
    e.preventDefault()
    if (busy) return
    const body = Object.fromEntries(new FormData(e.currentTarget))
    fail('')
    setCodeError('')
    if (hosted && register && setup) {
      const code = setupValue(body.setup_code)
      if (
        !code ||
        /^NIVRA_SETUP_CODE$/i.test(code) ||
        /^[*•●·]+$/.test(code) ||
        /^[A-Z_][A-Z0-9_]*=.+/.test(code) ||
        code === body.password
      ) {
        rejectCode(
          'Copy the value beside NIVRA_SETUP_CODE in Render. Keep it separate from your new password.',
        )
        return
      }
      body.setup_code = code
    }
    loading(true)
    try {
      const action = register ? (setup || !hosted ? 'register' : 'signup') : 'login'
      if (register && body.password !== body.password2) throw new Error('Passwords do not match.')
      const data = await request('/auth/' + action + '/', { body })
      setSession({ access: data.access, refresh: data.refresh })
      signIn(data.user || (await request('/auth/me/', { auth: true })))
      close()
    } catch (err) {
      if (hosted && register && setup && err.status === 403) {
        const status = await request('/health/').catch(() => null)
        if (status?.owner_setup === false) {
          setClosed(true)
          toggle(false)
          fail(
            'Owner setup is closed. If you already created the account, sign in with your username and password.',
          )
        } else {
          rejectCode(
            'Code did not match. Copy the current NIVRA_SETUP_CODE value from Render again. Your other entries are still here.',
          )
        }
      } else {
        fail(err.message)
      }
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
    <Modal title={register ? (setup ? 'Set up owner access' : 'Create your account') : 'Sign in'}>
      <p>
        {register
          ? setup
            ? 'Use the private one-time setup code from Render.'
            : 'Save a watchlist, test strategies and explore historical stock prices. Choose a password of at least 12 characters.'
          : 'Use your username or email to open your dashboard.'}{' '}
        Reloading signs you out.
      </p>
      {checking && <small role="status">Connecting to the private server…</small>}
      {offline && <p role="alert">Server unavailable. Reopen this window to retry.</p>}
      <form key={register ? 'register' : 'login'} onSubmit={submit}>
        {hosted && register && setup && (
          <div className="owner-code">
            <label>
              Owner setup code
              <input
                ref={codeInput}
                name="setup_code"
                type="password"
                autoComplete="one-time-code"
                placeholder="Paste the value from Render"
                required
                aria-invalid={Boolean(codeError)}
                aria-describedby={codeError ? 'setup-error' : undefined}
                onChange={() => setCodeError('')}
                onPaste={(e) => {
                  if (/[\r\n]/.test(e.clipboardData.getData('text').trim())) {
                    e.preventDefault()
                    rejectCode('Paste only the single line for NIVRA_SETUP_CODE.')
                  }
                }}
              />
            </label>
            {codeError && (
              <p role="alert" id="setup-error" className="negative">
                {codeError}
              </p>
            )}
          </div>
        )}
        <label>
          {register ? 'Username' : 'Username or email'}
          <input autoComplete="username" name="username" required maxLength={150} />
        </label>
        {register && (
          <label>
            Email
            <input autoComplete="email" name="email" type="email" required />
          </label>
        )}
        <label>
          {hosted && register ? 'New password (12+ characters)' : 'Password'}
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
      {(!setup || !closed) && (
        <button
          className="text-btn"
          disabled={busy}
          onClick={() => {
            toggle(!register)
            fail('')
            setCodeError('')
          }}
        >
          {register
            ? 'Already registered? Sign in'
            : setup
              ? 'Set up owner access'
              : 'New here? Create account'}
        </button>
      )}
    </Modal>
  )
}
