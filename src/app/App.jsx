import { msg } from '../locale.js'
import { useEffect, useLayoutEffect, useState } from 'react'
import { Database, AlertTriangle, RefreshCw } from 'lucide-react'
import { parseRecording, getRun, selectFrame, firstDifference } from '../engine/index.js'
import { Header, Hero } from '../components/Shared.jsx'
import { OrderEditor } from '../components/OrderEditor.jsx'
import { Timeline } from '../components/Timeline.jsx'
import { Ledger, Prediction } from '../components/Ledger.jsx'
import Inspector, { Difference } from '../components/Inspector.jsx'
import Explore from '../components/Explore.jsx'
import Landing from './Landing.jsx'
import usePlayer, { browserLocation } from './usePlayer.js'

function Lesson({ db, start }) {
  const [state, act] = usePlayer(start)
  useLayoutEffect(() => {
    if (!start) return
    const player = document.getElementById('player')
    player.focus({ preventScroll: true })
    if (start.autoplay && window.innerWidth <= 740) {
      document.querySelector('.timeline').scrollIntoView({ block: 'center' })
    } else {
      window.scrollTo(0, 0)
    }
  }, [start])
  const { step, order, mode } = state
  const run = getRun(db, mode, order)
  const frame = selectFrame(run, step)
  const plain = getRun(db, 'plain', order)
  const difference = firstDifference(plain, run, step)
  const controls = { state, act }
  return (
    <>
      <a className="skip-link" href="#player">
        {msg('Skip to player')}
      </a>
      <Header db={db} {...controls} />
      <main className="wrap">
        {state.error && (
          <div className="notice" role="alert">
            <AlertTriangle />
            {msg(state.error)}
            <button className="link" onClick={() => act('reset')}>
              {msg('Open supported lesson')}
            </button>
          </div>
        )}
        <Hero />
        <div id="player" className="workspace" tabIndex={-1}>
          <OrderEditor {...controls} />
          <Prediction {...controls} frame={frame} />
          <Timeline run={run} difference={difference} {...controls} />
          <Ledger frame={frame} />
        </div>
        <Difference run={run} plain={plain} difference={difference} {...controls} />
        <Inspector {...controls} run={run} />
        {state.attempted && <Explore {...controls} db={db} />}
        <footer>
          <a href={location.protocol === 'file:' ? '?page=labs' : '/labs'}>{msg('Explore labs')}</a>
          <span>
            <Database />
            {msg('Recorded on PostgreSQL')} {db.postgres} · {db.isolation}
          </span>
          <span>{msg('Two transactions · One observer')}</span>
        </footer>
      </main>
    </>
  )
}

async function loadData(signal) {
  const embedded = document.querySelector('#recording')
  if (embedded) return parseRecording(embedded.textContent)
  const response = await fetch('/traces/last-ticket-v1.json', { signal, cache: 'no-cache' })
  if (!response.ok) throw Error('Could not load the recording')
  return parseRecording(await response.text())
}

// Bare home URLs show the walkthrough. Existing query links (including file:
// links) and versioned URLs always go through the strict replay parser.
function isHome() {
  return (
    !location.search &&
    (location.protocol === 'file:' || ['/', '/index.html'].includes(location.pathname))
  )
}

function Pages({ db }) {
  const [home, setHome] = useState(isHome)
  const [start, setStart] = useState(null)
  const [demo, setDemo] = useState('AABB')
  const [order, setOrder] = useState('ABBA')

  useEffect(() => {
    const restore = () => {
      setStart(null)
      setHome(isHome())
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])

  function openLab(order, mode = 'plain', step = 0, autoplay = false) {
    const selection = { order, mode, step }
    try {
      history.pushState(null, '', browserLocation(selection))
    } catch {
      // Some standalone file viewers block history changes.
    }
    setStart({ selection, autoplay })
    setHome(false)
  }

  return home ? (
    <Landing db={db} openLab={openLab} demo={demo} setDemo={setDemo} order={order} setOrder={setOrder} />
  ) : (
    <Lesson db={db} start={start} />
  )
}

export default function App() {
  const [db, setDb] = useState(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    loadData(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setDb(data)
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
    return () => controller.abort()
  }, [attempt])
  if (db) return <Pages db={db} />
  return (
    <>
      <Header />
      <main className="wrap">
        <Hero />
        {error ? (
          <section role="alert" className="panel offline">
            <h2>{msg('Recording unavailable')}</h2>
            <p>{msg('The lesson data is missing or could not be verified. No results are shown.')}</p>
            <button
              className="btn primary"
              onClick={() => {
                setError(false)
                setAttempt((n) => n + 1)
              }}
            >
              <RefreshCw />
              {msg('Retry')}
            </button>
          </section>
        ) : (
          <div role="status">{msg('Loading the recorded transactions…')}</div>
        )}
      </main>
    </>
  )
}
