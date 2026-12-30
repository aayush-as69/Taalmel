import { useEffect, useState } from 'react'
import { Database, AlertTriangle, RefreshCw } from 'lucide-react'
import { parseRecording, getRun, selectFrame, firstDifference } from '../engine/index.js'
import { Header, Hero } from '../components/Shared.jsx'
import { OrderEditor } from '../components/OrderEditor.jsx'
import { Timeline } from '../components/Timeline.jsx'
import { Ledger, Prediction } from '../components/Ledger.jsx'
import Inspector, { Difference } from '../components/Inspector.jsx'
import Explore from '../components/Explore.jsx'
import usePlayer from './usePlayer.js'

function Lesson({ db }) {
  const [state, act] = usePlayer()
  const { step, order, mode } = state
  const run = getRun(db, mode, order)
  const frame = selectFrame(run, step)
  const plain = getRun(db, 'plain', order)
  const difference = firstDifference(plain, run, step)
  const controls = { state, act }
  return (
    <>
      <a className="skip-link" href="#player">
        Skip to player
      </a>
      <Header db={db} {...controls} />
      <main className="wrap">
        {state.error && (
          <div className="notice" role="alert">
            <AlertTriangle />
            {state.error}
            <button className="link" onClick={() => act('reset')}>
              Open supported lesson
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
          <span>
            <Database />
            Recorded on PostgreSQL {db.postgres} · {db.isolation}
          </span>
          <span>Two transactions · One observer</span>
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
  if (db) return <Lesson db={db} />
  return (
    <>
      <Header />
      <main className="wrap">
        <Hero />
        {error ? (
          <section role="alert" className="panel offline">
            <h2>Recording unavailable</h2>
            <p>The lesson data is missing or could not be verified. No results are shown.</p>
            <button
              className="btn primary"
              onClick={() => {
                setError(false)
                setAttempt((n) => n + 1)
              }}
            >
              <RefreshCw />
              Retry
            </button>
          </section>
        ) : (
          <div role="status">Loading the recorded transactions…</div>
        )}
      </main>
    </>
  )
}
