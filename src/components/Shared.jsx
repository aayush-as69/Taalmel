import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Copy, Share2, Moon, Sun, Database, Download, X, Check, Ticket } from 'lucide-react'
import { exportName, exportReplay, replayPath } from '../engine/index.js'
import { Mark, TicketArt } from './Art.jsx'

export function Dialog({ title, onDismiss, children }) {
  const dialog = useRef(null)
  useLayoutEffect(() => {
    const node = dialog.current
    const opener = document.activeElement
    node.showModal()
    return () => {
      node.close()
      if (opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-labelledby="dialog-title"
      onCancel={onDismiss}
      onClick={(event) => {
        if (event.target === event.currentTarget) onDismiss()
      }}
    >
      <div className="dialog-body">
        <div className="between">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon subtle" aria-label="Close" onClick={onDismiss}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

function Share({ state, db, onDismiss }) {
  const local = location.protocol === 'file:'
  const link = (local ? '' : location.origin) + replayPath(state)
  const [message, setMessage] = useState('')
  const input = useRef(null)
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setMessage('Copied')
    } catch {
      input.current?.select()
      setMessage('Select the link and copy it manually.')
    }
  }
  const download = () => {
    const data = JSON.stringify(exportReplay(db, state), null, 2)
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
    const a = document.createElement('a')
    a.download = exportName(state)
    a.href = url
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  return (
    <Dialog title="Share replay" onDismiss={onDismiss}>
      <p>
        Open {state.order} at turn {state.step} of 4. Predictions stay private.
      </p>
      {local && (
        <p>
          This offline copy provides a relative link. Add the path to a hosted copy of Taalmel, or append
          the query after the local filename.
        </p>
      )}
      <label className="field">
        Replay link
        <input ref={input} readOnly value={link} onFocus={(e) => e.target.select()} />
      </label>
      <button className="btn primary" onClick={copy}>
        {message === 'Copied' ? <Check /> : <Copy />}Copy replay link
      </button>
      <span className="copy-status" role="status">
        {message}
      </span>
      <hr />
      <h3>Export recording</h3>
      <p>The JSON includes the full four-turn trace, its source details and your current turn.</p>
      <button className="btn outline" onClick={download}>
        <Download />
        Download JSON
      </button>
    </Dialog>
  )
}

export function Brand({ home }) {
  return (
    <a className="brand" href={home ? '#home' : location.protocol === 'file:' ? location.pathname : '/'}>
      <Mark />
      Taalmel<span lang="hi">तालमेल</span>
      <span className="sr"> home</span>
    </a>
  )
}

export function ThemeToggle() {
  const [dark, setDark] = useState(() => {
    try {
      return (
        (localStorage.getItem('taalmel-theme') ||
          (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark'
      )
    } catch {
      return false
    }
  })
  useEffect(() => {
    const theme = dark ? 'dark' : 'light'
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('taalmel-theme', theme)
    } catch {
      /* Storage is optional. */
    }
  }, [dark])
  return (
    <button
      className="icon subtle"
      aria-label={'Use ' + (dark ? 'light' : 'dark') + ' theme'}
      onClick={() => setDark(!dark)}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  )
}

export function Header({ db, state, act }) {
  const [sharing, setSharing] = useState(false)
  useEffect(() => {
    function close() {
      setSharing(false)
    }
    window.addEventListener('popstate', close)
    return () => window.removeEventListener('popstate', close)
  }, [])
  return (
    <>
      <header className="mast">
        <div className="wrap between">
          <Brand />
          <div className="flex tools">
            {db && (
              <span className="source">
                <Database />
                Recorded on PostgreSQL {db.postgres} <span aria-hidden="true">·</span> {db.isolation}
              </span>
            )}
            <ThemeToggle />
            {db && (
              <button
                className="btn outline"
                aria-label="Share replay"
                onClick={() => {
                  act('pause')
                  setSharing(true)
                }}
              >
                <Share2 />
                Share<span className="long"> replay</span>
              </button>
            )}
          </div>
        </div>
      </header>
      {sharing && <Share db={db} state={state} onDismiss={() => setSharing(false)} />}
    </>
  )
}
export function Hero() {
  return (
    <section className="intro">
      <div>
        <span className="eyebrow">
          <Ticket />
          The last ticket
        </span>
        <h1>
          Can you sell the last ticket <em>twice?</em>
        </h1>
        <p>Two buyers, one ticket. Change the order of requests and see who gets a receipt.</p>
      </div>
      <TicketArt />
    </section>
  )
}
